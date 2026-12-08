# Rafaelli Ribeiro Lash Designer — app

App web (PWA) do estúdio de extensão de cílios: site, agendamento online, ficha de anamnese,
área da cliente, painel administrativo e Clube de Assinatura.

- **Stack:** Next.js 16 (App Router, Server Actions) · Tailwind CSS 4 · Supabase (Postgres, Auth, RLS, Storage, pg_cron) · Vercel
- **Idioma/formatos:** pt-BR, R$, dd/mm/aaaa, fuso America/Sao_Paulo
- **Arquitetura e modelo de dados:** [`docs/ARQUITETURA.md`](docs/ARQUITETURA.md)

## O que está pronto (Fase 0 + Fase 1)

| Área | Conteúdo |
|---|---|
| Site | Início, serviços, Clube (planos), cuidados pós, privacidade, botão de WhatsApp, PWA instalável e com página offline |
| Cadastro | Login sem senha (código por e-mail), cadastro rápido com aceite LGPD (versão, data, IP), indicação |
| Anamnese | Ficha de saúde com termo versionado, alertas para a profissional, revisão periódica |
| Agendamento | Escolha de unidade → serviço → dia/horário livre → resumo (preço, sinal, saldo do plano). Manutenção com preço por dias desde a última aplicação. Aprovação pela ADM ou automática para assinantes |
| Minha conta | Próximos horários, confirmar presença, reagendar, cancelar (com política), adicionar à agenda (.ics/Google), histórico com fotos, assinatura, meus dados, exportar dados (LGPD), excluir conta |
| Painel ADM | Dashboard, agenda (dia/semana/mês, arrastar para remarcar, bloqueios), aprovação em 1 toque, clientes (ficha, tags, anamnese, consentimentos), assinantes (registro manual de pagamento), serviços, financeiro (lançamentos, contas a pagar, despesas fixas, taxas, meta), mensagens (fila de WhatsApp “clique para enviar” e modelos), configurações, auditoria |
| Banco | Todas as tabelas das fases 1–3, regras de negócio em funções SQL transacionais, RLS em todas as tabelas, trilha de auditoria, rotina diária idempotente |

**Fase 2** (em andamento): ✅ contratação online do Clube via Asaas — mensal, sem fidelidade e sem
multa, no cartão (cobrança automática) ou Pix; ativação e renovação automáticas pelo webhook;
cancelamento pela cliente em Minha conta (vale até o fim do mês pago). Pendente: sinal via Pix automático. **Fase 3**: envio automático de
WhatsApp por API, estoque, campanhas, fidelidade e cupons.

## Rodando localmente

Pré-requisitos: Node 20+ e um projeto Supabase (gratuito serve) ou o [Supabase CLI](https://supabase.com/docs/guides/cli) com Docker.

```bash
npm install
```

```bash
cp .env.example .env.local
```

Preencha o `.env.local` (veja a tabela abaixo) e aplique o banco:

**Opção A — Supabase CLI local (Docker):**

```bash
npx supabase init
```

```bash
npx supabase start
```

```bash
npx supabase db reset
```

O `db reset` aplica `supabase/migrations/*` e o `supabase/seed.sql`. Use a URL e as chaves que o `supabase start` imprime.

**Opção B — projeto na nuvem:** no SQL Editor do Supabase, rode na ordem os arquivos de
`supabase/migrations/` e depois `supabase/seed.sql` (ou `npx supabase link` + `npx supabase db push`).

```bash
npm run dev
```

Abra http://localhost:3000.

### Dados de exemplo (seed)

O seed cria as 2 unidades, horários de atendimento, 11 serviços com preços de mercado, 3 planos
do Clube, categorias financeiras, taxas, despesas fixas, 20 modelos de mensagem e **12 clientes
fictícias** (`@exemplo.com`) em situações variadas: assinantes ativas, inadimplente, pausada,
agendamento pendente com sinal, aniversariante, sem anamnese, com falta etc.

> Antes de publicar em produção, apague as clientes fictícias:
> `delete from auth.users where email like '%@exemplo.com';`

### Tornar a Rafaelli administradora

Antes do primeiro login dela, rode no SQL Editor:

```sql
insert into public.staff_invites (email, role) values ('EMAIL-DA-RAFAELLI', 'admin');
```

No primeiro acesso com esse e-mail o perfil já nasce como ADM e é vinculado à profissional.
Se ela já tiver entrado antes: `update public.profiles set role = 'admin' where email = 'EMAIL-DA-RAFAELLI';`

### Testes

| Comando | O que verifica |
|---|---|
| `npm run typecheck` | Tipos TypeScript |
| `npm run lint` | ESLint |
| `npm test` | Testes unitários (formatação de R$, datas, telefone, CPF, calendário) |
| `npm run test:db` | Regras de negócio e RLS em SQL (antecedência, sobreposição, sinal, créditos do plano, cancelamento tardio, falta, idempotência da rotina diária, reagendamento, permissões) |
| `npm run test:concurrency` | Disputa real: 6 clientes no mesmo horário → só 1 consegue; 4 agendamentos com 1 crédito → só 1 usa |

Os testes de banco precisam de um Postgres 15+ local com `btree_gist`
(`PGHOST`, `PGPORT`, `PGUSER` no ambiente). O script cria o banco `lash_test`, aplica um
stub mínimo do Supabase (`supabase/tests/00_supabase_stub.sql`), as migrações e o seed.

## Variáveis de ambiente

| Variável | Onde | Para quê |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | navegador + servidor | URL do projeto Supabase |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | navegador + servidor | Chave pública (protegida por RLS) |
| `SUPABASE_SERVICE_ROLE_KEY` | **só servidor** | Registro de consentimento com IP, exclusão de conta, cron, webhooks. Nunca exponha |
| `NEXT_PUBLIC_SITE_URL` | ambos | URL pública (links de e-mail, .ics) |
| `CRON_SECRET` | servidor | Protege `/api/cron/*` (`openssl rand -hex 32`) |
| `RESEND_API_KEY` | servidor | Envio de e-mails transacionais. Vazio = só registra no log |
| `EMAIL_FROM` | servidor | Remetente, ex.: `Rafaelli Ribeiro Lash <agenda@seudominio.com.br>` |
| `ASAAS_API_URL` / `ASAAS_API_KEY` / `ASAAS_WEBHOOK_TOKEN` | servidor | Fase 2 (veja abaixo) |

## Configuração do Supabase

1. **Auth → Providers → Email:** habilitado, *Confirm email* ligado.
2. **Auth → URL Configuration:** *Site URL* = `NEXT_PUBLIC_SITE_URL`; em *Redirect URLs* adicione `https://SEU-DOMINIO/auth/confirm`.
3. **Auth → Emails → Magic Link** e **Confirm signup:** cole o conteúdo de
   `supabase/templates/magic_link.html` (mostra o código de 6 dígitos e o botão “Entrar”).
4. **Auth → SMTP:** configure um SMTP próprio (o Resend fornece um). O SMTP padrão do
   Supabase é limitado a poucos e-mails por hora e não serve para produção.
5. **Database → Extensions:** `pg_cron` e `btree_gist` (as migrações tentam habilitar).
   Com `pg_cron` ativo, a rotina diária roda às 06:00 (Brasília) sozinha.
6. **Storage:** os buckets `public-assets` (público) e `client-photos` (privado) são criados pela migração.

## Deploy (Vercel)

1. Suba o repositório no GitHub e importe na Vercel (framework Next.js detectado).
2. Cadastre as variáveis de ambiente de produção.
3. **Região:** as funções do site devem ficar na mesma região do banco. O projeto atual do Supabase
   está em `us-east-1`, então `vercel.json` usa `iad1` (Washington). Se o banco for recriado em
   São Paulo (`sa-east-1`), troque para `gru1`.
4. **Cron:** `vercel.json` agenda `/api/cron/dispatch` (envio da fila de e-mails) 1x por dia, às
   08:00 de Brasília, o limite do plano Hobby. Para enviar lembretes ao longo do dia, use o plano Pro
   (troque para `*/15 * * * *`) ou um agendador externo gratuito (ex.: cron-job.org) chamando
   `https://SEU-DOMINIO/api/cron/dispatch` a cada 15 min com o header `Authorization: Bearer $CRON_SECRET`.
   A rotina diária roda no pg_cron; `/api/cron/daily` é a alternativa se ele não estiver disponível.
5. Aponte o domínio e atualize *Site URL* / *Redirect URLs* no Supabase.
6. **Backup:** o plano Pro do Supabase faz backup diário. No plano gratuito, agende um
   `pg_dump` semanal (ex.: GitHub Action) para um armazenamento privado.

## Pagamentos — Asaas (Clube de Assinatura)

**Como funciona:** a cliente toca em *Quero assinar* → `/clube/assinar/[plano]` (login, CPF, aceite dos
termos com IP) → o servidor cria cliente e assinatura mensal no Asaas (`CREDIT_CARD` ou `PIX`) e
redireciona para a página de pagamento do Asaas. O webhook confirma o pagamento e chama
`subscription_payment_confirmed` (ativa, libera as sessões do mês e lança a receita). Sem fidelidade:
o cancelamento remove a assinatura no Asaas na hora e a cliente usa o que já pagou até `cancel_at`;
`finish_scheduled_cancellations()` encerra no dia (pg_cron + `/api/cron/dispatch`).

1. Crie a conta em https://sandbox.asaas.com e gere a chave de API (Integrações → Chave de API).
2. `ASAAS_API_URL=https://api-sandbox.asaas.com/v3` e `ASAAS_API_KEY=<chave do sandbox>`.
3. Gere um token (`openssl rand -hex 32`) e salve em `ASAAS_WEBHOOK_TOKEN`.
4. Em Integrações → Webhooks, cadastre `https://SEU-DOMINIO/api/webhooks/asaas` com o mesmo token,
   versão v3, eventos de **Cobranças** e **Assinaturas**, fila sincronizada ligada.
5. Teste no sandbox: assine um plano, pague com cartão de teste ou "confirmar pagamento" no Pix,
   confira a assinatura ativa e cancele em Minha conta.
6. **Produção:** valide a conta real, gere a chave de produção, troque `ASAAS_API_URL=https://api.asaas.com/v3`,
   `ASAAS_API_KEY` e recadastre o webhook na conta de produção. Nenhum dado de cartão passa pelo nosso servidor.

Sem `ASAAS_API_URL`/`ASAAS_API_KEY`, o botão leva ao WhatsApp. Assinaturas combinadas fora do site
continuam com **Assinantes → Registrar pago**; o sinal dos agendamentos segue por Pix manual.

## Segurança e LGPD

- RLS em todas as tabelas; clientes só leem os próprios dados. Regras críticas (vagas, créditos, preços) rodam em funções SQL com travas: o navegador nunca decide preço ou disponibilidade.
- Sem dados de cartão armazenados. Fotos de clientes em bucket privado com URL assinada.
- Consentimentos com versão, data/hora e IP. Exportação de dados (JSON) e exclusão com anonimização (mantém registros financeiros obrigatórios sem identificar a pessoa).
- Toda alteração administrativa fica em **Auditoria**.

## Estrutura

```
src/app/(site)/        site público, agendamento, anamnese, Minha conta
src/app/admin/         painel administrativo
src/app/actions/       Server Actions (validação com zod → funções SQL)
src/app/api/           cron, webhook, .ics, exportação LGPD
src/lib/               supabase, formatação pt-BR, calendário, WhatsApp, e-mail
supabase/migrations/   esquema, funções, RLS, storage/cron
supabase/seed.sql      dados de exemplo
supabase/tests/        testes SQL
scripts/               testes de banco/concorrência e gerador de ícones
```
