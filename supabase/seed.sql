-- =============================================================================
-- SEED — dados iniciais e de exemplo (valores editáveis no painel)
-- Datas são relativas a "hoje", então o seed sempre gera uma agenda atual.
-- Clientes fictícias usam e-mails @exemplo.com (não recebem mensagens reais).
-- =============================================================================

-- ---------- Configurações e textos ------------------------------------------
insert into public.studio_settings (id, pix_key, pix_holder_name, contact_email, aftercare_text, cancellation_policy_text,
                                    privacy_policy_text, anamnesis_term_text, club_terms_text)
values (1, '41991467139', 'Rafaelli Ribeiro', null,
$t$## Primeiras 24 horas
- Não molhe os cílios (banho de rosto, piscina, sauna e vapor).
- Evite maquiagem nos olhos e não esfregue.

## No dia a dia
- Escove os cílios todos os dias com a escovinha que você recebeu.
- Lave os cílios com espuma de limpeza própria para extensão, sem óleo.
- **Não use demaquilante oleoso nem bifásico**: o óleo dissolve a cola.
- Evite dormir de bruços com o rosto no travesseiro.
- Não use curvex nem rímel à prova d'água.
- Não puxe os fios: deixe que caiam naturalmente.

## Manutenção
- Agende a manutenção a cada 15 a 21 dias para manter o volume.
- Depois de 21 dias pode ser necessária uma nova aplicação.

Sentiu ardência, vermelhidão ou coceira? Fale com a gente pelo WhatsApp.$t$,
$t$- Cancelamentos e reagendamentos devem ser feitos com pelo menos **24 horas** de antecedência.
- Cancelamento com menos de 24h ou falta: o sinal não é devolvido. Para assinantes, a sessão do ciclo é consumida.
- Tolerância de atraso: **15 minutos**. Depois disso o atendimento pode ser reduzido ou remarcado.
- O sinal é abatido do valor do atendimento.$t$,
$t$# Política de Privacidade

**Rafaelli Ribeiro Lash Designer** trata seus dados pessoais conforme a Lei Geral de Proteção de Dados (Lei 13.709/2018).

## Quais dados coletamos
- Cadastro: nome, e-mail, WhatsApp e data de aniversário.
- Saúde (ficha de anamnese): alergias e condições oculares, **somente** para garantir a segurança do procedimento.
- Atendimentos: histórico, técnica utilizada e fotos de antes e depois.
- Pagamentos: CPF e dados de cobrança, apenas para assinaturas e pagamentos online. **Dados de cartão nunca passam pelo nosso sistema**: são processados pelo gateway de pagamento.

## Para que usamos
- Agendar e realizar os atendimentos com segurança.
- Enviar confirmações e lembretes dos seus horários.
- Promoções e novidades, **somente** se você autorizar.

## Fotos
As fotos ficam em armazenamento privado. Só são publicadas na galeria com sua autorização expressa.

## Seus direitos
Você pode, a qualquer momento, em "Minha conta" → "Privacidade": baixar seus dados, corrigi-los, revogar o consentimento de marketing ou excluir sua conta.

## Contato
WhatsApp (41) 99146-7139 · Instagram @lashrafaelliribeiro$t$,
$t$Declaro que as informações da ficha de anamnese são verdadeiras e completas. Fui informada sobre o procedimento de extensão de cílios, seus cuidados e possíveis reações (como irritação ou alergia à cola) e autorizo sua realização. Comprometo-me a comunicar qualquer mudança no meu estado de saúde antes de cada atendimento.$t$,
$t$# Termos de adesão ao Clube de Assinatura

1. A assinatura é mensal e renovada automaticamente todo mês, no cartão de crédito ou no Pix.
2. As sessões do plano são liberadas quando a mensalidade é paga e valem até o fim do ciclo.
3. Sessões não utilizadas expiram no fim do ciclo, salvo quando o plano permitir acúmulo.
4. É necessário respeitar o intervalo mínimo entre sessões definido no plano.
5. Com pagamento em atraso, o uso das sessões fica bloqueado até a regularização. Após 7 dias de atraso a assinatura é suspensa e, após 30 dias, cancelada.
6. Não há fidelidade nem multa: a assinatura pode ser cancelada a qualquer momento em Minha conta → Assinatura. As sessões já pagas continuam valendo até o fim do mês em andamento.
7. A pausa pode ser solicitada por até 60 dias por ano, sujeita a aprovação.
8. A política de cancelamento de horários vale também para assinantes: cancelamento com menos de 24h consome a sessão.$t$);

insert into public.loyalty_settings (id, enabled) values (1, false);

-- ---------- Locais -----------------------------------------------------------
insert into public.locations (id, name, neighborhood, city, address, maps_url, sort_order) values
  ('10000000-0000-0000-0000-000000000001', 'Studio Fazenda Rio Grande', 'Nações', 'Fazenda Rio Grande',
   'Bairro Nações, Fazenda Rio Grande - PR', 'https://www.google.com/maps/search/?api=1&query=Bairro+Na%C3%A7%C3%B5es+Fazenda+Rio+Grande+PR', 1),
  ('10000000-0000-0000-0000-000000000002', 'Studio Curitiba', 'Novo Mundo', 'Curitiba',
   'Bairro Novo Mundo, Curitiba - PR', 'https://www.google.com/maps/search/?api=1&query=Novo+Mundo+Curitiba+PR', 2);

-- ---------- Profissional e expediente ----------------------------------------
insert into public.professionals (id, display_name) values
  ('20000000-0000-0000-0000-000000000001', 'Rafaelli Ribeiro');

-- seg/qua/sex em Fazenda Rio Grande; ter/qui/sáb em Curitiba
insert into public.working_hours (professional_id, location_id, weekday, start_time, end_time) values
  ('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 1, '09:00', '18:00'),
  ('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 3, '09:00', '18:00'),
  ('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 5, '09:00', '18:00'),
  ('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000002', 2, '09:00', '19:00'),
  ('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000002', 4, '09:00', '19:00'),
  ('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000002', 6, '08:00', '14:00');

-- ---------- Catálogo ---------------------------------------------------------
insert into public.service_categories (id, name, sort_order) values
  ('30000000-0000-0000-0000-000000000001', 'Aplicação', 1),
  ('30000000-0000-0000-0000-000000000002', 'Manutenção', 2),
  ('30000000-0000-0000-0000-000000000003', 'Remoção', 3),
  ('30000000-0000-0000-0000-000000000004', 'Lash Lifting', 4),
  ('30000000-0000-0000-0000-000000000005', 'Sobrancelhas', 5);

insert into public.services (id, category_id, kind, name, description, price_cents, duration_min, material_cost_cents, plan_eligible, sort_order) values
  ('40000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000001', 'application', 'Fio a Fio (Clássico)',
   'Um fio sintético aplicado em cada fio natural. Resultado natural, ideal para a primeira extensão.', 16000, 120, 1800, false, 1),
  ('40000000-0000-0000-0000-000000000002', '30000000-0000-0000-0000-000000000001', 'application', 'Volume Brasileiro',
   'Fios em formato de Y que dão mais preenchimento com leveza. O queridinho do studio.', 18000, 120, 2200, false, 2),
  ('40000000-0000-0000-0000-000000000003', '30000000-0000-0000-0000-000000000001', 'application', 'Volume Egípcio',
   'Fios em W com efeito marcante e acabamento definido.', 19000, 130, 2400, false, 3),
  ('40000000-0000-0000-0000-000000000004', '30000000-0000-0000-0000-000000000001', 'application', 'Volume Russo',
   'Fans feitos à mão com fios ultrafinos: volume intenso e macio.', 22000, 150, 3000, false, 4),
  ('40000000-0000-0000-0000-000000000005', '30000000-0000-0000-0000-000000000001', 'application', 'Fox Eyes / Efeito Delineado',
   'Mapping que alonga o canto externo e cria um olhar levantado.', 21000, 150, 2800, false, 5),
  ('40000000-0000-0000-0000-000000000006', '30000000-0000-0000-0000-000000000001', 'application', 'Mega Volume',
   'Máximo de densidade para quem ama um olhar dramático.', 25000, 180, 3500, false, 6),
  ('40000000-0000-0000-0000-000000000007', '30000000-0000-0000-0000-000000000002', 'maintenance', 'Manutenção',
   'Reposição dos fios para manter o volume. Valor conforme os dias desde o último atendimento.', 14000, 75, 1200, true, 7),
  ('40000000-0000-0000-0000-000000000008', '30000000-0000-0000-0000-000000000003', 'removal', 'Remoção',
   'Remoção segura da extensão com removedor próprio, sem danificar os fios naturais.', 5000, 30, 500, true, 8),
  ('40000000-0000-0000-0000-000000000009', '30000000-0000-0000-0000-000000000004', 'other', 'Lash Lifting',
   'Curvatura e nutrição dos cílios naturais, com duração de 6 a 8 semanas.', 13000, 60, 1500, true, 9),
  ('40000000-0000-0000-0000-000000000010', '30000000-0000-0000-0000-000000000005', 'other', 'Brow Lamination',
   'Alinhamento e fixação dos fios da sobrancelha para um efeito penteado.', 12000, 60, 1300, true, 10),
  ('40000000-0000-0000-0000-000000000011', '30000000-0000-0000-0000-000000000005', 'other', 'Design de Sobrancelha',
   'Design personalizado respeitando o formato do seu rosto.', 5000, 30, 300, true, 11);

-- Todos os serviços nos dois locais
insert into public.service_locations (service_id, location_id)
select s.id, l.id from public.services s cross join public.locations l;

-- Manutenção: até 15 dias = R$ 100; 16 a 21 dias = R$ 120; acima = R$ 140 (base)
insert into public.service_price_tiers (service_id, max_days, price_cents) values
  ('40000000-0000-0000-0000-000000000007', 15, 10000),
  ('40000000-0000-0000-0000-000000000007', 21, 12000);

-- ---------- Planos do clube --------------------------------------------------
insert into public.plans (id, name, slug, description, icon, highlight, price_cents, compare_price_cents,
                          quarterly_discount_pct, semiannual_discount_pct,
                          sessions_per_cycle, extras_per_cycle, max_subscribers, setup_fee_cents,
                          setup_included_after_months, min_commitment_months, early_cancel_fee_mode,
                          early_cancel_fee_base_cents, rollover_cycles, min_days_between_sessions,
                          outside_discount_pct, priority_advance_days, removal_every_months, removal_discount_pct, sort_order) values
  ('50000000-0000-0000-0000-000000000001', 'Plano Essencial', 'essencial',
   '1 manutenção por mês para manter seus cílios sempre bonitos.', 'sparkles', false,
   11900, 14000, null, null, 1, 0, 30, 16000, null, 0, 'none', 0, 0, 20, 5, 30, null, 0, 1),
  ('50000000-0000-0000-0000-000000000002', 'Plano Sempre Linda', 'sempre-linda',
   '2 manutenções por mês (a cada ~15 dias): volume impecável o tempo todo.', 'heart', true,
   17900, 20000, null, null, 2, 0, 30, 16000, null, 0, 'none', 0, 0, 12, 10, 30, 6, 50, 2),
  ('50000000-0000-0000-0000-000000000003', 'Plano Premium', 'premium',
   '2 manutenções + 1 serviço extra por mês (Lash Lifting, Brow Lamination ou Design de Sobrancelha), 15% de desconto nos demais serviços e prioridade na agenda.', 'crown', false,
   25900, 33000, null, null, 2, 1, 20, 0, null, 0, 'none', 0, 1, 12, 15, 45, 4, 100, 3);

insert into public.plan_services (plan_id, service_id, credit_type) values
  ('50000000-0000-0000-0000-000000000001', '40000000-0000-0000-0000-000000000007', 'maintenance'),
  ('50000000-0000-0000-0000-000000000002', '40000000-0000-0000-0000-000000000007', 'maintenance'),
  ('50000000-0000-0000-0000-000000000003', '40000000-0000-0000-0000-000000000007', 'maintenance'),
  ('50000000-0000-0000-0000-000000000003', '40000000-0000-0000-0000-000000000009', 'extra'),
  ('50000000-0000-0000-0000-000000000003', '40000000-0000-0000-0000-000000000010', 'extra'),
  ('50000000-0000-0000-0000-000000000003', '40000000-0000-0000-0000-000000000011', 'extra');

-- ---------- Financeiro: categorias e taxas -----------------------------------
insert into public.finance_categories (type, name, system_key) values
  ('income',  'Atendimentos avulsos', 'service_revenue'),
  ('income',  'Receita recorrente (clube)', 'recurring_revenue'),
  ('income',  'Sinais de agendamento', 'deposit'),
  ('income',  'Venda de produtos', 'product_sales'),
  ('income',  'Cursos', 'courses_income'),
  ('income',  'Outras receitas', 'other_income'),
  ('expense', 'Materiais', 'materials'),
  ('expense', 'Aluguel', 'rent'),
  ('expense', 'Energia', 'energy'),
  ('expense', 'Internet', 'internet'),
  ('expense', 'Marketing', 'marketing'),
  ('expense', 'Cursos e capacitação', 'courses'),
  ('expense', 'Taxas de cartão', 'card_fees'),
  ('expense', 'Taxas do gateway', 'gateway_fees'),
  ('expense', 'Transporte entre locais', 'transport'),
  ('expense', 'Impostos', 'taxes'),
  ('expense', 'Devolução de sinais', 'deposit_refund'),
  ('expense', 'Outras despesas', 'other_expense');

insert into public.payment_method_fees (method, installments, fee_pct, fee_fixed_cents) values
  ('pix', 1, 0, 0), ('cash', 1, 0, 0), ('debit', 1, 1.37, 0), ('credit', 1, 3.15, 0),
  ('credit_installments', 2, 4.99, 0), ('credit_installments', 3, 5.99, 0),
  ('gateway_pix', 1, 0, 199), ('gateway_card', 1, 2.99, 49), ('gateway_boleto', 1, 0, 199);

insert into public.recurring_expenses (description, category_id, amount_cents, due_day, location_id) values
  ('Aluguel da sala — Curitiba', (select id from public.finance_categories where system_key = 'rent'), 60000, 5,
   '10000000-0000-0000-0000-000000000002'),
  ('Internet', (select id from public.finance_categories where system_key = 'internet'), 10000, 10, null),
  ('Impulsionamento Instagram', (select id from public.finance_categories where system_key = 'marketing'), 15000, 15, null);

insert into public.revenue_goals (month, target_cents)
values (date_trunc('month', current_date)::date, 800000);

-- ---------- Modelos de mensagem ----------------------------------------------
-- Variáveis: {nome} {data} {hora} {local} {endereco} {servico} {valor} {sinal} {chave_pix}
--            {plano} {saldo_sessoes} {proxima_cobranca} {link} {link_agendar} {link_cuidados} {motivo}
insert into public.message_templates (key, title, channels, is_marketing, subject, body) values
  ('appointment_received', 'Pedido de agendamento recebido', '{whatsapp,email}', false, 'Recebemos seu pedido de agendamento',
   E'Oi, {nome}! 💕 Recebemos seu pedido de *{servico}* para {data} às {hora} ({local}).\nAssim que confirmarmos você recebe uma mensagem.\nSinal: {sinal} — Pix: {chave_pix}\nAcompanhe em {link}'),
  ('appointment_confirmed', 'Agendamento confirmado', '{whatsapp,email}', false, 'Seu horário está confirmado ✨',
   E'Oi, {nome}! Seu horário está *confirmado* ✨\n{servico}\n📅 {data} às {hora}\n📍 {local}\nTolerância de 15 min. Até lá!'),
  ('appointment_rejected', 'Agendamento recusado', '{whatsapp,email}', false, 'Não conseguimos confirmar seu horário',
   E'Oi, {nome}. Infelizmente não conseguimos confirmar o horário de {data} às {hora}. {motivo}\nEscolha outro horário em {link_agendar} 💕'),
  ('appointment_cancelled', 'Cancelamento confirmado', '{whatsapp,email}', false, 'Cancelamento confirmado',
   E'Oi, {nome}. O seu horário de {data} às {hora} foi cancelado. Quando quiser, é só agendar de novo: {link_agendar}'),
  ('appointment_rescheduled', 'Reagendamento', '{whatsapp,email}', false, 'Seu horário foi alterado',
   E'Oi, {nome}! Seu horário de {servico} agora é {data} às {hora} ({local}).'),
  ('reminder_24h', 'Lembrete 24h antes', '{whatsapp}', false, 'Lembrete do seu horário amanhã',
   E'Oi, {nome}! Passando para lembrar do seu horário *amanhã, {data} às {hora}* ({local}) 💕\nConfirme sua presença: {link}\nVenha sem maquiagem nos olhos e sem lentes de contato.'),
  ('aftercare', 'Cuidados pós-aplicação', '{whatsapp}', false, 'Cuidados com seus cílios',
   E'{nome}, seus cílios ficaram lindos! ✨ Nas primeiras 24h não molhe e não use demaquilante oleoso. Escove todos os dias. Todos os cuidados: {link_cuidados}'),
  ('review_request', 'Pedido de avaliação', '{whatsapp}', false, 'Como foi seu atendimento?',
   E'{nome}, o que achou do resultado? Sua opinião é muito importante para mim 🥰 Se puder, me marca no Instagram @lashrafaelliribeiro!'),
  ('maintenance_reminder', 'Lembrete de manutenção', '{whatsapp}', false, 'Hora da manutenção',
   E'Oi, {nome}! Já faz uns dias desde o seu último atendimento. Que tal agendar sua manutenção para manter o volume? 💕 {link_agendar}'),
  ('reactivation', 'Reativação de cliente', '{whatsapp}', true, 'Saudades de você!',
   E'Oi, {nome}! Faz tempo que você não vem ao studio. Preparei uma condição especial para a sua volta 💕 Agende em {link_agendar}'),
  ('birthday', 'Aniversário', '{whatsapp}', true, 'Feliz aniversário!',
   E'Feliz aniversário, {nome}! 🎂✨ Para comemorar, você ganha um desconto especial válido neste mês. É só me chamar!'),
  ('anamnesis_review', 'Revisão anual da ficha', '{whatsapp,email}', false, 'Atualize sua ficha de anamnese',
   E'Oi, {nome}! Já faz um ano que você preencheu sua ficha de saúde. Por segurança, revise antes do próximo atendimento: {link}'),
  ('subscription_offer', 'Oferta do clube para avulsas', '{whatsapp}', true, 'Conheça o Clube de Assinatura',
   E'{nome}, você já é de casa! 💕 Sabia que com o Clube de Assinatura você economiza em todas as manutenções? Veja os planos: {link_agendar}'),
  ('club_welcome', 'Boas-vindas ao clube', '{whatsapp,email}', false, 'Bem-vinda ao Clube!',
   E'Bem-vinda ao Clube, {nome}! 👑 Seu {plano} está ativo e você tem {saldo_sessoes} sessão(ões) disponíveis. Agende agora: {link_agendar}'),
  ('club_payment_confirmed', 'Mensalidade paga', '{email}', false, 'Pagamento confirmado',
   E'Oi, {nome}! Recebemos o pagamento do {plano}. Suas sessões foram renovadas: {saldo_sessoes} disponível(is). Próxima cobrança: {proxima_cobranca}.'),
  ('club_charge_upcoming', 'Aviso de cobrança (3 dias antes)', '{email}', false, 'Sua mensalidade vence em 3 dias',
   E'Oi, {nome}! Sua mensalidade do {plano} vence em {proxima_cobranca}.'),
  ('club_payment_failed', 'Falha no pagamento', '{whatsapp,email}', false, 'Não conseguimos processar seu pagamento',
   E'Oi, {nome}. Não conseguimos processar a mensalidade do seu plano. Para continuar usando suas sessões, regularize em {link}'),
  ('club_sessions_left', 'Sessões disponíveis no ciclo', '{whatsapp}', false, 'Você ainda tem sessões',
   E'{nome}, você ainda tem {saldo_sessoes} sessão(ões) neste ciclo! Agende até {proxima_cobranca}: {link_agendar}'),
  ('club_pause_end', 'Fim da pausa', '{whatsapp,email}', false, 'Sua assinatura voltou',
   E'Oi, {nome}! Sua pausa terminou e sua assinatura está ativa de novo 💕 {link_agendar}'),
  ('club_cancelled', 'Cancelamento da assinatura', '{whatsapp,email}', false, 'Assinatura cancelada',
   E'Oi, {nome}. Sua assinatura foi cancelada. Você é sempre bem-vinda de volta 💕');

-- =============================================================================
-- DADOS DE EXEMPLO (clientes fictícias, agendamentos e finanças)
-- =============================================================================
do $seed$
declare
  frg  uuid := '10000000-0000-0000-0000-000000000001';
  cwb  uuid := '10000000-0000-0000-0000-000000000002';
  prof uuid := '20000000-0000-0000-0000-000000000001';
  s_fio uuid := '40000000-0000-0000-0000-000000000001';
  s_br  uuid := '40000000-0000-0000-0000-000000000002';
  s_ru  uuid := '40000000-0000-0000-0000-000000000004';
  s_man uuid := '40000000-0000-0000-0000-000000000007';
  s_lif uuid := '40000000-0000-0000-0000-000000000009';
  p_ess uuid := '50000000-0000-0000-0000-000000000001';
  p_sl  uuid := '50000000-0000-0000-0000-000000000002';
  p_pre uuid := '50000000-0000-0000-0000-000000000003';
  cat_serv uuid := (select id from public.finance_categories where system_key = 'service_revenue');
  cat_rec  uuid := (select id from public.finance_categories where system_key = 'recurring_revenue');
  cat_dep  uuid := (select id from public.finance_categories where system_key = 'deposit');
  cat_mat  uuid := (select id from public.finance_categories where system_key = 'materials');
  cat_tra  uuid := (select id from public.finance_categories where system_key = 'transport');
  today date := (now() at time zone 'America/Sao_Paulo')::date;
  r record;
  v_sub uuid; v_charge uuid; v_cycle uuid; v_appt uuid;
  -- próxima data (estritamente futura) para um dia da semana (0 = domingo)
  nxt_tue date; nxt_wed date; nxt_thu date;
begin
  nxt_tue := today + (((2 - extract(dow from today)::int) + 7) % 7) + case when extract(dow from today) = 2 then 7 else 0 end;
  nxt_wed := today + (((3 - extract(dow from today)::int) + 7) % 7) + case when extract(dow from today) = 3 then 7 else 0 end;
  nxt_thu := today + (((4 - extract(dow from today)::int) + 7) % 7) + case when extract(dow from today) = 4 then 7 else 0 end;

  -- Clientes ------------------------------------------------------------------
  for r in select * from (values
    ('60000000-0000-0000-0000-000000000001'::uuid, 'Ana Paula Souza',  'ana@exemplo.com',      '+5541999990001', date '1994-03-12', true,  array['Assinante']),
    ('60000000-0000-0000-0000-000000000002'::uuid, 'Bruna Carvalho',   'bruna@exemplo.com',    '+5541999990002', date '1998-07-25', true,  array['Assinante']),
    ('60000000-0000-0000-0000-000000000003'::uuid, 'Camila Ferreira',  'camila@exemplo.com',   '+5541999990003', date '1990-11-02', true,  array['Assinante', 'VIP']),
    ('60000000-0000-0000-0000-000000000004'::uuid, 'Daniela Lima',     'daniela@exemplo.com',  '+5541999990004', date '1996-01-18', false, array['Assinante']),
    ('60000000-0000-0000-0000-000000000005'::uuid, 'Eduarda Rocha',    'eduarda@exemplo.com',  '+5541999990005', date '2000-05-30', true,  array['Assinante']),
    ('60000000-0000-0000-0000-000000000006'::uuid, 'Fernanda Alves',   'fernanda@exemplo.com', '+5541999990006', date '1993-09-09', true,  array[]::text[]),
    ('60000000-0000-0000-0000-000000000007'::uuid, 'Gabriela Martins', 'gabriela@exemplo.com', '+5541999990007', date '1999-12-20', true,  array[]::text[]),
    ('60000000-0000-0000-0000-000000000008'::uuid, 'Helena Costa',     'helena@exemplo.com',   '+5541999990008', (today + 2 - interval '27 years')::date, true, array[]::text[]),
    ('60000000-0000-0000-0000-000000000009'::uuid, 'Isabela Gomes',    'isabela@exemplo.com',  '+5541999990009', date '2001-04-14', false, array[]::text[]),
    ('60000000-0000-0000-0000-000000000010'::uuid, 'Juliana Ribeiro',  'juliana@exemplo.com',  '+5541999990010', date '1997-08-03', false, array['costuma faltar']),
    ('60000000-0000-0000-0000-000000000011'::uuid, 'Larissa Pereira',  'larissa@exemplo.com',  '+5541999990011', date '1995-06-21', true,  array['alérgica', 'sensível']),
    ('60000000-0000-0000-0000-000000000012'::uuid, 'Mariana Santos',   'mariana@exemplo.com',  '+5541999990012', date '1992-02-27', true,  array[]::text[])
  ) as t(id, name, email, phone, birth, mkt, tags) loop
    insert into auth.users (id, email, raw_user_meta_data) values (r.id, r.email, jsonb_build_object('full_name', r.name));
    update public.profiles set full_name = r.name, whatsapp = r.phone, birth_date = r.birth, marketing_opt_in = r.mkt,
           tags = r.tags, profile_completed_at = now() - interval '90 days', created_at = now() - interval '90 days'
    where id = r.id;
    insert into public.consents (client_id, type, version, accepted_at, ip) values (r.id, 'lgpd', 1, now() - interval '90 days', '177.0.0.1');
    if r.mkt then
      insert into public.consents (client_id, type, version, accepted_at, ip) values (r.id, 'marketing', 1, now() - interval '90 days', '177.0.0.1');
    end if;
  end loop;
  update public.profiles set no_show_count = 2 where id = '60000000-0000-0000-0000-000000000010';

  -- Anamneses (todas menos a Isabela, que ainda vai preencher)
  insert into public.anamneses (client_id, allergy_latex, eye_sensitivity, contact_lenses, sleep_position, filled_at, review_due_at)
  select id, id = '60000000-0000-0000-0000-000000000011', id = '60000000-0000-0000-0000-000000000011',
         id = '60000000-0000-0000-0000-000000000003', 'costas', now() - interval '90 days', today + 275
  from public.profiles where role = 'client' and id <> '60000000-0000-0000-0000-000000000009';

  -- Histórico de atendimentos avulsos realizados (com entrada no financeiro)
  for r in select * from (values
    ('60000000-0000-0000-0000-000000000006'::uuid, s_br,  frg, 60, 18000, 'pix'::payment_method),
    ('60000000-0000-0000-0000-000000000006'::uuid, s_man, frg, 40, 12000, 'pix'),
    ('60000000-0000-0000-0000-000000000006'::uuid, s_man, cwb, 19, 12000, 'debit'),
    ('60000000-0000-0000-0000-000000000008'::uuid, s_fio, cwb, 45, 16000, 'credit'),
    ('60000000-0000-0000-0000-000000000011'::uuid, s_fio, frg, 30, 16000, 'cash'),
    ('60000000-0000-0000-0000-000000000012'::uuid, s_ru,  cwb, 70, 22000, 'pix'),
    ('60000000-0000-0000-0000-000000000007'::uuid, s_lif, frg, 8,  13000, 'pix'),
    ('60000000-0000-0000-0000-000000000001'::uuid, s_br,  cwb, 40, 18000, 'pix'),
    ('60000000-0000-0000-0000-000000000002'::uuid, s_br,  frg, 33, 18000, 'credit'),
    ('60000000-0000-0000-0000-000000000003'::uuid, s_ru,  cwb, 38, 22000, 'pix'),
    ('60000000-0000-0000-0000-000000000004'::uuid, s_br,  frg, 50, 18000, 'pix')
  ) as t(client, service, loc, days_ago, amount, method) loop
    insert into public.appointments (client_id, professional_id, location_id, service_id, starts_at, ends_at, blocked_until,
                                     status, price_cents, paid_cents, payment_method, created_at)
    select r.client, prof, r.loc, r.service,
           ((today - r.days_ago) + time '10:00') at time zone 'America/Sao_Paulo',
           ((today - r.days_ago) + time '10:00') at time zone 'America/Sao_Paulo' + make_interval(mins => sv.duration_min),
           ((today - r.days_ago) + time '10:00') at time zone 'America/Sao_Paulo' + make_interval(mins => sv.duration_min + 15),
           'done', r.amount, r.amount, r.method, now() - make_interval(days => r.days_ago + 3)
    from public.services sv where sv.id = r.service
    returning id into v_appt;
    insert into public.transactions (type, category_id, source, description, amount_cents, fee_cents, payment_method,
                                     status, occurred_on, paid_at, location_id, client_id, appointment_id)
    select 'income', cat_serv, 'appointment_payment', sv.name, r.amount,
           public._fee_for(r.method, 1, r.amount), r.method, 'paid', today - r.days_ago,
           now() - make_interval(days => r.days_ago), r.loc, r.client, v_appt
    from public.services sv where sv.id = r.service;
  end loop;

  -- Falta registrada
  insert into public.appointments (client_id, professional_id, location_id, service_id, starts_at, ends_at, blocked_until, status, price_cents)
  values ('60000000-0000-0000-0000-000000000010', prof, cwb, s_fio,
          ((today - 20) + time '15:00') at time zone 'America/Sao_Paulo',
          ((today - 20) + time '17:00') at time zone 'America/Sao_Paulo',
          ((today - 20) + time '17:15') at time zone 'America/Sao_Paulo', 'no_show', 16000);

  -- Assinaturas -----------------------------------------------------------------
  -- Ativas: Ana (Sempre Linda), Bruna (Essencial), Camila (Premium)
  for r in select * from (values
    ('60000000-0000-0000-0000-000000000001'::uuid, p_sl,  17900, 2, 0, 'gateway_pix'::payment_method),
    ('60000000-0000-0000-0000-000000000002'::uuid, p_ess, 11900, 1, 0, 'gateway_card'),
    ('60000000-0000-0000-0000-000000000003'::uuid, p_pre, 25900, 2, 1, 'gateway_card')
  ) as t(client, plan, price, sessions, extras, method) loop
    insert into public.subscriptions (client_id, plan_id, status, payment_method, started_at, commitment_ends_at, next_billing_date, gateway_subscription_id)
    values (r.client, r.plan, 'active', r.method, now() - interval '40 days', today + 50, today + 20, 'sandbox_sub_' || substr(r.client::text, 35))
    returning id into v_sub;
    -- ciclo anterior (fechado) e atual (pago há 10 dias)
    insert into public.charges (client_id, subscription_id, kind, amount_cents, net_amount_cents, due_date, status, payment_method, paid_at, gateway_charge_id)
    values (r.client, v_sub, 'subscription', r.price, r.price - 199, today - 40, 'paid', r.method, now() - interval '40 days', 'sandbox_pay_a_' || substr(r.client::text, 35))
    returning id into v_charge;
    insert into public.subscription_cycles (subscription_id, period_start, period_end, charge_id, closed_at)
    values (v_sub, today - 40, today - 10, v_charge, now() - interval '10 days');
    insert into public.transactions (type, category_id, source, description, amount_cents, fee_cents, payment_method, status, occurred_on, paid_at, client_id, charge_id)
    values ('income', cat_rec, 'subscription_charge', 'Mensalidade do clube', r.price, 199, r.method, 'paid', today - 40, now() - interval '40 days', r.client, v_charge);

    insert into public.charges (client_id, subscription_id, kind, amount_cents, net_amount_cents, due_date, status, payment_method, paid_at, gateway_charge_id)
    values (r.client, v_sub, 'subscription', r.price, r.price - 199, today - 10, 'paid', r.method, now() - interval '10 days', 'sandbox_pay_b_' || substr(r.client::text, 35))
    returning id into v_charge;
    insert into public.subscription_cycles (subscription_id, period_start, period_end, charge_id)
    values (v_sub, today - 10, today + 20, v_charge) returning id into v_cycle;
    insert into public.transactions (type, category_id, source, description, amount_cents, fee_cents, payment_method, status, occurred_on, paid_at, client_id, charge_id)
    values ('income', cat_rec, 'subscription_charge', 'Mensalidade do clube', r.price, 199, r.method, 'paid', today - 10, now() - interval '10 days', r.client, v_charge);
    -- próxima cobrança
    insert into public.charges (client_id, subscription_id, kind, amount_cents, due_date, status, payment_method, gateway_charge_id)
    values (r.client, v_sub, 'subscription', r.price, today + 20, 'pending', r.method, 'sandbox_pay_c_' || substr(r.client::text, 35));

    insert into public.session_credits (subscription_id, cycle_id, type, expires_at)
    select v_sub, v_cycle, 'maintenance', ((today + 20)::timestamp at time zone 'America/Sao_Paulo') from generate_series(1, r.sessions);
    insert into public.session_credits (subscription_id, cycle_id, type, expires_at)
    select v_sub, v_cycle, 'extra', ((today + 20)::timestamp at time zone 'America/Sao_Paulo') from generate_series(1, r.extras);
    insert into public.subscription_events (subscription_id, type, actor_kind) values (v_sub, 'created', 'client'), (v_sub, 'payment_confirmed', 'gateway');
  end loop;

  -- Ana: 1 manutenção já feita neste ciclo (crédito usado) + 1 agendada (crédito reservado)
  v_sub := (select id from public.subscriptions where client_id = '60000000-0000-0000-0000-000000000001');
  insert into public.appointments (client_id, professional_id, location_id, service_id, starts_at, ends_at, blocked_until,
                                   status, price_cents, discount_cents, subscription_id)
  values ('60000000-0000-0000-0000-000000000001', prof, cwb, s_man,
          ((today - 7) + time '09:00') at time zone 'America/Sao_Paulo',
          ((today - 7) + time '10:15') at time zone 'America/Sao_Paulo',
          ((today - 7) + time '10:30') at time zone 'America/Sao_Paulo', 'done', 12000, 12000, v_sub)
  returning id into v_appt;
  update public.session_credits set status = 'used', appointment_id = v_appt
  where id = (select id from public.session_credits where subscription_id = v_sub and type = 'maintenance' limit 1);

  insert into public.appointments (client_id, professional_id, location_id, service_id, starts_at, ends_at, blocked_until,
                                   status, price_cents, discount_cents, subscription_id)
  values ('60000000-0000-0000-0000-000000000001', prof, cwb, s_man,
          (nxt_tue + time '09:00') at time zone 'America/Sao_Paulo',
          (nxt_tue + time '10:15') at time zone 'America/Sao_Paulo',
          (nxt_tue + time '10:30') at time zone 'America/Sao_Paulo', 'confirmed', 10000, 10000, v_sub)
  returning id into v_appt;
  update public.session_credits set status = 'reserved', appointment_id = v_appt
  where id = (select id from public.session_credits where subscription_id = v_sub and type = 'maintenance' and status = 'available' limit 1);

  -- Camila: manutenção agendada na quinta (crédito reservado)
  v_sub := (select id from public.subscriptions where client_id = '60000000-0000-0000-0000-000000000003');
  insert into public.appointments (client_id, professional_id, location_id, service_id, starts_at, ends_at, blocked_until,
                                   status, price_cents, discount_cents, subscription_id)
  values ('60000000-0000-0000-0000-000000000003', prof, cwb, s_man,
          (nxt_thu + time '14:00') at time zone 'America/Sao_Paulo',
          (nxt_thu + time '15:15') at time zone 'America/Sao_Paulo',
          (nxt_thu + time '15:30') at time zone 'America/Sao_Paulo', 'confirmed', 12000, 12000, v_sub)
  returning id into v_appt;
  update public.session_credits set status = 'reserved', appointment_id = v_appt
  where id = (select id from public.session_credits where subscription_id = v_sub and type = 'maintenance' and status = 'available' limit 1);

  -- Daniela: assinatura em atraso (cobrança vencida há 3 dias)
  insert into public.subscriptions (client_id, plan_id, status, payment_method, started_at, commitment_ends_at, next_billing_date, past_due_since)
  values ('60000000-0000-0000-0000-000000000004', p_sl, 'past_due', 'gateway_card', now() - interval '63 days', today + 27, today - 3, today - 3)
  returning id into v_sub;
  insert into public.charges (client_id, subscription_id, kind, amount_cents, due_date, status, payment_method, attempts, gateway_charge_id)
  values ('60000000-0000-0000-0000-000000000004', v_sub, 'subscription', 17900, today - 3, 'overdue', 'gateway_card', 2, 'sandbox_pay_d');
  insert into public.subscription_events (subscription_id, type, actor_kind) values (v_sub, 'payment_failed', 'gateway');

  -- Eduarda: assinatura pausada (viagem)
  insert into public.subscriptions (client_id, plan_id, status, payment_method, started_at, commitment_ends_at, next_billing_date, paused_from, paused_until, pause_days_used_year)
  values ('60000000-0000-0000-0000-000000000005', p_ess, 'paused', 'gateway_pix', now() - interval '120 days', today - 30, today + 15, today - 15, today + 15, 30)
  returning id into v_sub;
  insert into public.subscription_events (subscription_id, type, data, actor_kind)
  values (v_sub, 'paused', jsonb_build_object('reason', 'Viagem'), 'admin');

  -- Agendamentos futuros de avulsas ----------------------------------------------
  -- Gabriela: pendente de aprovação, sinal de 30% aguardando
  insert into public.appointments (client_id, professional_id, location_id, service_id, starts_at, ends_at, blocked_until,
                                   status, price_cents, deposit_cents, deposit_status, client_notes)
  values ('60000000-0000-0000-0000-000000000007', prof, cwb, s_br,
          (nxt_tue + time '11:00') at time zone 'America/Sao_Paulo',
          (nxt_tue + time '13:00') at time zone 'America/Sao_Paulo',
          (nxt_tue + time '13:15') at time zone 'America/Sao_Paulo', 'pending', 18000, 5400, 'awaiting', 'Primeira vez no volume brasileiro!');

  -- Fernanda: manutenção pendente
  insert into public.appointments (client_id, professional_id, location_id, service_id, starts_at, ends_at, blocked_until,
                                   status, price_cents, deposit_cents, deposit_status)
  values ('60000000-0000-0000-0000-000000000006', prof, frg, s_man,
          (nxt_wed + time '13:00') at time zone 'America/Sao_Paulo',
          (nxt_wed + time '14:15') at time zone 'America/Sao_Paulo',
          (nxt_wed + time '14:30') at time zone 'America/Sao_Paulo', 'pending', 14000, 4200, 'awaiting');

  -- Helena: confirmado com sinal pago
  insert into public.appointments (client_id, professional_id, location_id, service_id, starts_at, ends_at, blocked_until,
                                   status, price_cents, deposit_cents, deposit_status)
  values ('60000000-0000-0000-0000-000000000008', prof, frg, s_fio,
          (nxt_wed + time '09:30') at time zone 'America/Sao_Paulo',
          (nxt_wed + time '11:30') at time zone 'America/Sao_Paulo',
          (nxt_wed + time '11:45') at time zone 'America/Sao_Paulo', 'confirmed', 16000, 4800, 'paid')
  returning id into v_appt;
  insert into public.transactions (type, category_id, source, description, amount_cents, payment_method, status, occurred_on, paid_at, location_id, client_id, appointment_id)
  values ('income', cat_dep, 'appointment_deposit', 'Sinal de agendamento', 4800, 'pix', 'paid', today - 1, now() - interval '1 day', frg,
          '60000000-0000-0000-0000-000000000008', v_appt);

  -- Bloqueio de exemplo: curso na próxima quinta de manhã
  insert into public.schedule_blocks (professional_id, location_id, starts_at, ends_at, reason)
  values (prof, null, (nxt_thu + time '09:00') at time zone 'America/Sao_Paulo', (nxt_thu + time '12:00') at time zone 'America/Sao_Paulo', 'Curso de atualização');

  -- Despesas do mês
  insert into public.transactions (type, category_id, description, amount_cents, payment_method, status, occurred_on, paid_at)
  values ('expense', cat_mat, 'Fios e cola (fornecedor)', 35000, 'pix', 'paid', today - 8, now() - interval '8 days'),
         ('expense', cat_tra, 'Combustível entre os studios', 8000, 'debit', 'paid', today - 3, now() - interval '3 days');

  -- Avaliações publicadas
  insert into public.reviews (client_id, author_name, rating, body, published) values
    ('60000000-0000-0000-0000-000000000006', 'Fernanda A.', 5, 'Atendimento impecável! Os cílios duram muito e ficam super naturais.', true),
    ('60000000-0000-0000-0000-000000000003', 'Camila F.', 5, 'O clube mudou minha vida: nunca mais fiquei com os cílios falhados.', true),
    ('60000000-0000-0000-0000-000000000008', 'Helena C.', 5, 'Rafaelli é super caprichosa e cuidadosa. Recomendo demais!', true);
end $seed$;

-- Antes do primeiro acesso da proprietária, cadastre o e-mail dela como ADM:
--   insert into public.staff_invites (email, role) values ('email-da-rafaelli@exemplo.com', 'admin');
