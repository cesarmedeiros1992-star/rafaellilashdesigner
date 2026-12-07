# Rafaelli Ribeiro Lash Designer — Arquitetura proposta (para aprovação)

> Versão 0.1 · 07/12/2026 · Status: **aguardando aprovação**
> Nenhum código foi escrito ainda. Este documento traz o modelo de dados, as regras críticas, a estrutura de telas e as dúvidas a resolver antes de codificar.

---

## 1. Stack confirmada

| Camada | Escolha | Por quê |
|---|---|---|
| Front | **Next.js 15 (App Router) + TypeScript + Tailwind + shadcn/ui** | SSR rápido em 4G, rotas de API para webhooks, deploy direto na Vercel |
| Formulários | react-hook-form + zod (validação compartilhada front/back) | máscaras de WhatsApp/CPF, validação de CPF |
| Datas | date-fns + date-fns-tz, tudo gravado em `timestamptz` (UTC) e exibido em `America/Sao_Paulo` | evita bug de fuso |
| Banco/Auth/Storage | **Supabase** (Postgres 15, Auth, Storage privado, RLS, Edge Functions, `pg_cron`) | |
| Pagamento | **Asaas** (recomendado — ver dúvida nº 1) | assinaturas nativas, Pix, Pix Automático, cartão tokenizado, boleto, sandbox, webhook com token |
| E-mail | Resend (link mágico via SMTP do Supabase + e-mails transacionais) | |
| WhatsApp | Fase 1: links `wa.me` gerados; camada `MessageProvider` com adaptadores (Z-API / Twilio / Meta Cloud) para a Fase 3 | |
| Agenda ADM | FullCalendar (pacotes MIT: dia/semana/mês + arrastar) | |
| Exportação | ExcelJS (.xlsx) e pdfmake (PDF) | |
| PWA | Serwist (service worker) + manifest gerado a partir das configurações | |

Valores monetários: sempre **inteiros em centavos** (`*_cents`). Nada de `float`.

---

## 2. Modelo de dados

Diagrama resumido dos relacionamentos principais:

```
auth.users 1─1 profiles ─┬─< consents
                         ├─< anamneses
                         ├─< appointments >─ services >─ service_categories
                         │        │  └─ locations, professionals
                         │        ├─1 lash_mappings
                         │        ├─< appointment_photos
                         │        └─0..1 session_credits
                         ├─< subscriptions >─ plans ─< plan_services >─ services
                         │        ├─< subscription_cycles ─< session_credits
                         │        ├─< charges (também sinais e taxas avulsas)
                         │        └─< subscription_events (log)
                         ├─< loyalty_ledger, coupon_redemptions, referrals
                         └─< notifications_outbox
transactions ─ (appointment | charge | inventory_purchase | recurring_expense)  ← chaves únicas = sem duplicidade
webhook_events (event_id único)  ← idempotência do gateway
audit_log                        ← toda ação da ADM
```

### 2.1 Configuração e pessoas

| Tabela | Campos principais | Observações |
|---|---|---|
| `studio_settings` (1 linha) | nome, logo_path, paleta (jsonb), instagram, whatsapp, chave_pix, tolerancia_atraso_min (15), intervalo_padrao_min (15), antecedencia_min_horas, antecedencia_max_dias_avulsa (15), antecedencia_max_dias_assinante (30), sinal_ativo, sinal_percentual (30), prazo_cancelamento_horas (24), dias_max_manutencao (21), textos (cuidados, política de cancelamento, privacidade, termos do clube, termo da anamnese — com versão), regras de inadimplência (dias_suspensao, dias_cancelamento, tentativas [1,3,5]), auto_confirmar_assinante, troca_plano_modo (`proximo_ciclo`/`imediato_proporcional`), pausa_max_dias_ano | Credenciais do gateway **não** ficam aqui: vão para Supabase Vault / variáveis de ambiente. O painel só mostra se estão configuradas |
| `locations` | nome, bairro, cidade, endereço, maps_url, ativo | seed: Nações (Fazenda Rio Grande) e Novo Mundo (Curitiba) |
| `profiles` (id = auth.users.id) | role (`client`/`admin`/`professional`), nome, email, whatsapp (E.164), data_nascimento, cpf (nullable, criptografado com pgcrypto), aceita_marketing, codigo_indicacao, indicada_por, tags[], faltas, cancelamentos_tardios, gateway_customer_id, deleted_at | CPF só é preenchido na assinatura/pagamento online |
| `professionals` | profile_id, nome_exibição, cor, ativo | hoje 1 linha (a proprietária); agenda, expediente e bloqueios já referenciam `professional_id` |
| `consents` | client_id, tipo (`lgpd`, `marketing`, `anamnese_termo`, `termos_clube`, `publicacao_foto`), versão do texto, aceito_em, ip, user_agent, revogado_em | prova do aceite digital |
| `anamneses` | client_id, respostas (colunas booleanas p/ cada item + jsonb p/ detalhes), consent_id, preenchida_em, revisar_em (+1 ano) | histórico preservado: cada revisão é uma nova linha |

### 2.2 Catálogo

| Tabela | Campos |
|---|---|
| `service_categories` | nome, ordem (Aplicação, Manutenção, Remoção, Lash Lifting, Sobrancelha…) |
| `services` | categoria, tipo (`aplicacao`/`manutencao`/`remocao`/`outro`), nome, descrição, foto, preço_cents, duração_min, intervalo_apos_min (nullable → usa padrão), custo_material_cents, elegivel_plano, ativo, ordem |
| `service_locations` | service_id, location_id |
| `service_price_tiers` | service_id, dias_ate (15, 21…), preço_cents — preço da manutenção conforme dias desde a última aplicação |

### 2.3 Agenda

| Tabela | Campos | Observações |
|---|---|---|
| `working_hours` | professional_id, location_id, dia_semana, início, fim | permite "segunda em FRG, terça em Curitiba" e múltiplas faixas no dia |
| `schedule_blocks` | professional_id, location_id (null = todos), início, fim, motivo | dia inteiro, faixa ou período |
| `reserved_windows` | professional_id, location_id, dia_semana ou data, início, fim, apenas_assinantes | faixas exclusivas de assinantes |
| `appointments` | client_id, professional_id, location_id, service_id, inicio, fim, bloqueado_ate (fim + intervalo), status (`pendente`, `confirmado`, `realizado`, `cancelado`, `nao_compareceu`), origem (`online`/`manual`), preço_cents, desconto_cents, cupom_id, sinal_cents, sinal_status, subscription_id, credit_id, cancelado_em, motivo, cancelamento_tardio, presença_confirmada_em, observações | **constraint de exclusão** (ver 3.1) |
| `appointment_status_history` | appointment_id, de, para, por, em | |
| `waitlist_entries` | client_id, location_id, service_id, data, prioridade (assinante primeiro), status, notificada_em | |

### 2.4 Prontuário

| Tabela | Campos |
|---|---|
| `lash_mappings` | appointment_id (único), técnica, curvatura, espessura, comprimentos (jsonb por região: canto interno, meio, externo…), cola (inventory_item_id), observações, reações |
| `appointment_photos` | appointment_id, storage_path (bucket **privado**), tipo (antes/depois), autorizada_publicação (→ exige `consents.publicacao_foto`) |
| `gallery_items` | photo_id, publicada, ordem (cópia otimizada em bucket público só se autorizada) |
| `reviews` | appointment_id, nota, texto, publicada |

### 2.5 Clube de Assinatura

| Tabela | Campos | Observações |
|---|---|---|
| `plans` | nome, descrição, ícone, preço_mensal_cents, ciclos_oferecidos (mensal/trimestral/semestral + desconto % de cada), sessões_por_ciclo, extras_por_ciclo, limite_vagas, ativo, taxa_adesão_cents, adesão_inclusa_com_fidelidade_meses, fidelidade_meses, multa_regra (`proporcional`, % ou valor), acúmulo_ciclos (0 ou 1), intervalo_min_dias_sessões (12), desconto_fora_plano_pct, antecedência_prioritária_dias, remoção_reaplicação_cada_meses, remoção_reaplicação_desconto_pct (100 = inclusa) | |
| `plan_services` | plan_id, service_id, tipo_credito (`manutencao`/`extra`) | quais serviços cada crédito cobre |
| `plan_locations` | plan_id, location_id | |
| `subscriptions` | client_id, plan_id, ciclo_cobrança, status (`aguardando_pagamento`, `ativa`, `em_atraso`, `suspensa`, `pausada`, `cancelada`), forma_pagamento, gateway_subscription_id, iniciada_em, fidelidade_até, próxima_cobrança, plano_pendente_id (troca no próximo ciclo), pausada_até, dias_pausa_usados_ano, cancelada_em, motivo_cancelamento, consent_id (termos) | índice único parcial: 1 assinatura não cancelada por cliente |
| `subscription_cycles` | subscription_id, início, fim, charge_id, status (`aberto`/`fechado`) | |
| `session_credits` | subscription_id, cycle_id, tipo (`manutencao`/`extra`/`remocao`), origem (`plano`, `acumulado`, `cortesia`, `indicacao`), status (`disponivel`, `reservado`, `usado`, `expirado`, `devolvido`), appointment_id (único), expira_em | **1 linha por crédito** → saldo = contagem, auditável, sem contador que desincroniza |
| `charges` | client_id, subscription_id?, appointment_id?, tipo (`mensalidade`, `sinal`, `adesão`, `multa`, `serviço`), gateway_charge_id (único), valor_cents, valor_líquido_cents, vencimento, status (`pendente`, `paga`, `vencida`, `falhou`, `estornada`, `cancelada`), forma, pago_em, link_fatura, tentativas | |
| `subscription_events` | subscription_id, tipo, dados (jsonb), por (cliente/admin/sistema), em | log completo |
| `pause_requests` | subscription_id, de, até, motivo, status, decidida_por | aprovação da ADM |
| `cancellation_surveys` | subscription_id, motivo, comentário, oferta_retenção_aceita | |
| `webhook_events` | provider, event_id (**único**), tipo, payload, recebido_em, processado_em, erro | idempotência |

### 2.6 Financeiro e estoque

| Tabela | Campos | Observações |
|---|---|---|
| `finance_categories` | tipo (entrada/saída), nome, chave_sistema (`receita_avulsa`, `receita_recorrente`, `sinal`, `taxa_gateway`, `compra_estoque`…) | |
| `payment_method_fees` | forma (pix, dinheiro, débito, crédito à vista, crédito Nx, boleto, gateway_pix, gateway_cartão), taxa_pct, taxa_fixa_cents | |
| `transactions` | tipo, categoria, valor_bruto_cents, taxa_cents, valor_líquido_cents, forma, data, location_id, status (`pago`/`a_pagar`), vencimento, descrição, **appointment_id único**, **charge_id único**, **inventory_purchase_id único**, (recurring_expense_id, competência) **único** | as chaves únicas garantem o critério de aceite 7 no nível do banco |
| `recurring_expenses` | descrição, categoria, valor, dia_vencimento, ativo | o cron gera o lançamento do mês |
| `revenue_goals` | mês, meta_cents | |
| `inventory_items` | nome, categoria, atributos (jsonb: curvatura, espessura, comprimento), unidade, qtd_atual, qtd_mínima, validade_após_aberto_dias | |
| `inventory_lots` | item_id, aberto_em, vence_em | validade da cola aberta |
| `inventory_purchases` + `inventory_movements` | compra → movimentos (+qtd) → `transactions` (saída) automática | |

### 2.7 Relacionamento e auditoria

| Tabela | Campos |
|---|---|
| `message_templates` | chave (`confirmacao`, `lembrete_24h`, `cuidados`, `manutencao`, `reativacao`, `aniversario`, `avaliacao`, `clube_boas_vindas`, `clube_cobranca_d3`, `clube_pago`, `clube_falha`, `clube_saldo`, `clube_fim_pausa`, `clube_cancelado`, `oferta_assinatura`), canal, assunto, corpo com variáveis `{nome} {data} {hora} {local} {plano} {saldo_sessoes}…`, ativo, gatilho_dias |
| `notifications_outbox` | client_id, template, canal, payload, agendada_para, status (`pendente`, `enviada`, `falhou`, `aguardando_clique` = link wa.me na fila da ADM), dedupe_key (**único**), enviada_em |
| `campaigns` + `campaign_recipients` | filtro (jsonb), template, criada_por |
| `loyalty_settings`, `loyalty_ledger` | regra (pontos ou cartão 10→1), multiplicador assinante; ledger com appointment_id único |
| `coupons` + `coupon_redemptions` | código, tipo (% / fixo), valor, validade, limite total e por cliente, aplica_em (serviços / planos / 1º mês), aniversário |
| `referrals` | indicadora, indicada, status, recompensa_concedida_em |
| `audit_log` | actor_id, ação, entidade, entidade_id, antes, depois, ip, em |

---

## 3. Regras críticas (onde mora o risco)

### 3.1 Concorrência na agenda (critério 3)
```sql
ALTER TABLE appointments ADD CONSTRAINT no_overlap
  EXCLUDE USING gist (professional_id WITH =, tstzrange(inicio, bloqueado_ate) WITH &&)
  WHERE (status IN ('pendente','confirmado'));
```
Mesmo que duas clientes cliquem no mesmo horário ao mesmo tempo, o Postgres rejeita a segunda. O front mostra "esse horário acabou de ser ocupado" e recarrega os horários.

### 3.2 Cálculo de horários livres
Função `get_available_slots(location, service, date, client)`:
expediente do local no dia − bloqueios − agendamentos ativos (com intervalo) − faixas reservadas (se não assinante) − antes da antecedência mínima − depois da antecedência máxima (30 dias assinante / 15 avulsa). Passo de 15 min; só retorna inícios em que `duração + intervalo` cabe inteiro.

### 3.3 Créditos de sessão (critérios 4 e 5)
Tudo em uma única função transacional `book_appointment(...)` (SECURITY DEFINER):
1. trava a assinatura (`SELECT … FOR UPDATE`);
2. recusa se status ≠ `ativa` (em atraso/suspensa → retorna link de regularização);
3. verifica intervalo mínimo entre sessões e serviço coberto pelo plano;
4. pega 1 crédito `disponivel` (`FOR UPDATE SKIP LOCKED`, o que expira primeiro) e marca `reservado` com o appointment_id (único);
5. insere o agendamento (a constraint 3.1 protege o horário).

Cancelamento dentro do prazo → crédito volta a `disponivel`. Fora do prazo → `usado` (perdido) e conta como cancelamento tardio. Realizado → `usado`. Falta → `usado` + contador de faltas.
Renovação: só quando o webhook confirma o pagamento do ciclo → fecha ciclo anterior (expira ou acumula 1 ciclo conforme plano) e cria os créditos do novo.

### 3.4 Webhook do gateway (critério 7)
`POST /api/webhooks/asaas` → valida o token do header → `INSERT INTO webhook_events (event_id) ON CONFLICT DO NOTHING` → se já existia, responde 200 e não faz nada → senão processa em transação (atualiza `charges`, `subscriptions`, cria ciclo/créditos, lança `transactions` com `charge_id` único). Dupla proteção: evento único + lançamento único.

### 3.5 Rotinas (pg_cron + Edge Functions), horário de Brasília
| Quando | Rotina |
|---|---|
| a cada 15 min | processar `notifications_outbox` (e-mail; WhatsApp quando houver API) |
| diário 06:00 | inadimplência: marcar em atraso → suspender após X dias (créditos bloqueados, agendamentos futuros → pendente) → cancelar após Y dias |
| diário 06:10 | expirar créditos de ciclos encerrados; fim de pausa |
| diário 08:00 | enfileirar lembretes: 24h antes, manutenção (D+15), reativação, aniversário, cobrança D-3, saldo de sessões a vencer, revisão anual de anamnese, oferta de assinatura |
| diário 08:00 | alertas ADM: estoque mínimo, cola vencendo, contas a pagar |
| dia 1, 00:30 | lançar despesas fixas do mês |
| diário | backup lógico (`pg_dump`) para bucket privado, além do backup nativo do Supabase |

### 3.6 Segurança / LGPD
- RLS em todas as tabelas: cliente lê/escreve só linhas com `client_id = auth.uid()`; `is_admin()` vê tudo. Escritas sensíveis (agendar, cancelar, créditos, financeiro) só via funções, nunca `INSERT` direto.
- ADM: senha forte + TOTP (MFA nativo do Supabase), rota `/admin` exige `aal2` quando 2FA ativado.
- Cartão nunca toca o servidor: checkout/tokenização do Asaas.
- "Exportar meus dados" (JSON + fotos) e "Excluir minha conta" (anonimiza perfil; registros financeiros mantidos de forma anônima pelo prazo fiscal).

---

## 4. Estrutura de telas

### 4.1 Área pública / cliente (mobile-first, botão flutuante de WhatsApp)
```
/                     Home: hero, serviços, Clube (cards + economia), galeria, avaliações, 2 locais, "Agendar agora"
/servicos             Catálogo completo
/clube                Planos e comparativo        /clube/[plano]  Resumo → termos → CPF → pagamento → confirmação
/cuidados             Cuidados pós-aplicação
/privacidade, /termos-clube
/entrar               E-mail → link mágico  (ou código, ver dúvida nº 3)
/cadastro             Nome, e-mail, WhatsApp, aniversário, LGPD, marketing (1 tela)
/anamnese             Ficha em etapas curtas + aceite do termo
/agendar              Stepper: local → serviço → data → horário → resumo/política → confirmar (+ sinal Pix, se avulsa)
/minha-conta          Próximos agendamentos (cancelar, reagendar, add. ao calendário)
  /historico  /fotos  /dados  /anamnese  /pontos  /indicar
  /assinatura         Plano, status, saldo, próxima cobrança, pagamentos/recibos, trocar forma, trocar plano, pausar, cancelar (retenção + pesquisa)
```
Meta do critério 1 (< 2 min): cadastro em 1 tela, anamnese só antes do 1º atendimento (pode ser feita após agendar, com lembrete), seleção de data/horário em chips grandes.

### 4.2 Painel ADM (`/admin`, desktop e celular)
```
Dashboard        Pendentes (aprovar/recusar em 1 toque), agenda hoje/semana, faturamento, caixa, aniversariantes, manutenções vencendo, KPIs do clube (ativas, MRR, vencendo 7d, inadimplentes, cancelamentos)
Agenda           Dia/semana/mês, filtro por local, cores por status, coroa nas assinantes, arrastar para reagendar, novo agendamento manual, bloqueios
Clientes         Lista + filtros/tags → Ficha: dados, anamnese, histórico, assinatura, faltas
  Atendimento    Mapping ("repetir último"), fotos antes/depois, finalizar + registrar pagamento
Assinantes       Lista/filtros, ações manuais (cortesia, estender ciclo, desconto, pausar, cancelar, isentar multa), alertas de baixo uso / candidatas a upgrade, pedidos de pausa
Planos           CRUD com todas as regras e vagas
Serviços         CRUD + faixas de preço da manutenção
Financeiro       Lançamentos, contas a pagar, fluxo diário/mensal, despesas fixas, taxas, metas
Estoque          Itens, compras, lotes de cola
Relatórios       Operação, financeiro, clientes, ocupação, clube (MRR, churn, LTV, uso de créditos, margem) — PDF/Excel
Mensagens        Fila de envios (links wa.me), modelos, campanhas, cupons, fidelidade, indicações, lista de espera
Configurações    Studio, marca, locais, expediente, políticas, textos, gateway, inadimplência
Auditoria        Log de ações
```

---

## 5. Plano de entrega

| Fase | Conteúdo | Observação |
|---|---|---|
| 0 | Repositório, Supabase, **migração completa do modelo acima** (todas as fases), RLS, seed, layout/identidade, PWA | o banco já nasce pronto para as fases 2 e 3, evitando migrações destrutivas depois |
| 1 (MVP) | Cadastro/login, anamnese, catálogo, agendamento com aprovação, agenda ADM e bloqueios, financeiro básico, lembretes wa.me | |
| 2 | Clube completo com Asaas sandbox, Minha assinatura, inadimplência, mapping e fotos, sinal Pix, lembretes de manutenção/aniversário | |
| 3 | Relatórios + exportação, estoque, fidelidade, cupons, indicação, lista de espera, horários reservados, API WhatsApp | |

Seed: 2 locais, 10 serviços sugeridos, 3 planos, ~12 clientes fictícias (avulsas, assinantes ativas, 1 em atraso, 1 pausada), agendamentos passados e futuros, lançamentos financeiros, itens de estoque.

---

## 6. Dúvidas a decidir antes de codificar

Ver a mensagem que acompanha este documento.
