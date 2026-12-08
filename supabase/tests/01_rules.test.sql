-- =============================================================================
-- Testes das regras de negócio e de segurança (rodam sobre o seed)
-- Cada bloco roda numa transação desfeita no final (testes independentes).
-- =============================================================================
\set QUIET on
create schema if not exists tests;
grant usage on schema tests to anon, authenticated;

create or replace function tests.login(p uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
end $$;
create or replace function tests.anon() returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('role', 'anon')::text, true);
  perform set_config('role', 'anon', true);
end $$;
create or replace function tests.sys() returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', '', true);
  perform set_config('role', 'postgres', true);
end $$;
-- Executa SQL e exige que falhe com a mensagem (código) informada
create or replace function tests.expect_error(p_sql text, p_code text) returns void language plpgsql as $$
begin
  execute p_sql;
  raise exception 'FALHOU: esperado erro % em: %', p_code, p_sql;
exception when others then
  if sqlerrm not like p_code || '%' then
    raise exception 'FALHOU: esperado %, veio "%" em: %', p_code, sqlerrm, p_sql;
  end if;
  raise notice '  ✓ recusado com %', p_code;
end $$;
create or replace function tests.ok(p boolean, p_msg text) returns void language plpgsql as $$
begin
  if p is distinct from true then raise exception 'FALHOU: %', p_msg; end if;
  raise notice '  ✓ %', p_msg;
end $$;
-- Primeiro horário livre (como visitante) para serviço/local nos próximos 15 dias
create or replace function tests.first_slot(p_loc uuid, p_service uuid, p_after date default null)
returns timestamptz language sql security definer as $$
  select s.starts_at from generate_series(coalesce(p_after, public._today()), public._today() + 15, interval '1 day') d,
       lateral public._available_slots(null, p_loc, p_service, d::date, null, true) s
  order by 1 limit 1
$$;
grant execute on all functions in schema tests to anon, authenticated;

-- Usuária ADM para os testes
insert into public.staff_invites (email, role) values ('adm@teste.com', 'admin');
insert into auth.users (id, email) values ('99999999-0000-0000-0000-000000000001', 'adm@teste.com');

\set QUIET off
\echo '== Critério 3: nenhum horário ocupado ou bloqueado aparece como livre'
begin;
do $$
declare
  v_bad integer;
  v_total integer;
  v_slots jsonb;
begin
  -- 1) coleta os horários como VISITANTE (o que o site mostra)
  perform tests.anon();
  select jsonb_agg(jsonb_build_object('loc', l.id, 'dur', sv.duration_min, 'buf', coalesce(sv.buffer_after_min, 15),
                                      'st', s.starts_at, 'en', s.ends_at))
    into v_slots
  from public.locations l cross join public.services sv,
       generate_series(public._today(), public._today() + 15, interval '1 day') d,
       lateral public.get_available_slots(l.id, sv.id, d::date) s;
  -- 2) confere como SISTEMA, enxergando todos os agendamentos e bloqueios
  perform tests.sys();
  with sl as (select * from jsonb_to_recordset(v_slots) as x(loc uuid, dur int, buf int, st timestamptz, en timestamptz))
  select count(*) filter (where
           exists (select 1 from public.appointments a where a.status in ('pending', 'confirmed')
                   and tstzrange(a.starts_at, a.blocked_until) && tstzrange(sl.st, sl.st + make_interval(mins => sl.dur + sl.buf)))
        or exists (select 1 from public.schedule_blocks b where tstzrange(b.starts_at, b.ends_at) && tstzrange(sl.st, sl.en))
        or not exists (select 1 from public.working_hours w where w.location_id = sl.loc
                       and w.weekday = extract(dow from sl.st at time zone 'America/Sao_Paulo')
                       and (sl.st at time zone 'America/Sao_Paulo')::time >= w.start_time
                       and (sl.en at time zone 'America/Sao_Paulo')::time <= w.end_time)
        or sl.st < now() + interval '2 hours'),
         count(*)
    into v_bad, v_total from sl;
  perform tests.anon();
  perform tests.ok(v_total > 100, format('gerou %s horários para testar', v_total));
  perform tests.ok(v_bad = 0, 'nenhum horário conflita com agendamento, bloqueio, expediente ou antecedência');
  perform tests.ok(not exists (select 1 from generate_series(public._today() + 16, public._today() + 40, interval '1 day') d,
                               lateral public.get_available_slots('10000000-0000-0000-0000-000000000002',
                                       '40000000-0000-0000-0000-000000000007', d::date)),
                   'avulsa não vê horários além de 15 dias');
end $$;
rollback;

\echo '== Agendamento de avulsa: pendente, com sinal; horário some da lista; sobreposição proibida'
begin;
do $$
declare
  v_slot timestamptz := tests.first_slot('10000000-0000-0000-0000-000000000002', '40000000-0000-0000-0000-000000000001');
  r jsonb;
begin
  perform tests.login('60000000-0000-0000-0000-000000000009');  -- Isabela (avulsa)
  r := public.book_appointment('10000000-0000-0000-0000-000000000002', '40000000-0000-0000-0000-000000000001', v_slot);
  perform tests.ok(r ->> 'status' = 'pending', 'agendamento online fica pendente de aprovação');
  perform tests.ok((r ->> 'deposit_cents')::int = 4800, 'sinal de 30% de R$ 160 = R$ 48');
  perform tests.ok(not exists (select 1 from public.get_available_slots('10000000-0000-0000-0000-000000000002',
                     '40000000-0000-0000-0000-000000000001', (v_slot at time zone 'America/Sao_Paulo')::date) s
                     where s.starts_at = v_slot), 'horário reservado sai da lista');
  perform tests.ok(not exists (select 1 from public.notifications_outbox), 'cliente não enxerga a fila de mensagens');
  perform tests.sys();
  perform tests.ok(exists (select 1 from public.notifications_outbox where appointment_id = (r ->> 'id')::uuid),
                   'mensagem de pedido recebido enfileirada');

  perform tests.login('60000000-0000-0000-0000-000000000010');  -- Juliana tenta o mesmo horário
  perform tests.expect_error(format($q$select public.book_appointment('10000000-0000-0000-0000-000000000002',
       '40000000-0000-0000-0000-000000000001', %L)$q$, v_slot), 'SLOT_UNAVAILABLE');

  -- Mesmo um INSERT direto (sem passar pela função) é barrado pelo banco
  perform tests.sys();
  perform tests.expect_error(format($q$insert into public.appointments (client_id, professional_id, location_id, service_id,
       starts_at, ends_at, blocked_until, status) values ('60000000-0000-0000-0000-000000000010',
       '20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000002',
       '40000000-0000-0000-0000-000000000001', %L, %L, %L, 'pending')$q$,
       v_slot + interval '30 min', v_slot + interval '90 min', v_slot + interval '105 min'),
       'conflicting key value violates exclusion constraint');
  raise notice '  ✓ constraint de exclusão impede sobreposição mesmo sem a função';
end $$;
rollback;

\echo '== Cadastro incompleto e visitante não agendam'
begin;
do $$
begin
  perform tests.anon();
  perform tests.expect_error($q$select public.book_appointment('10000000-0000-0000-0000-000000000002',
       '40000000-0000-0000-0000-000000000001', now() + interval '3 days')$q$, 'permission denied');
  perform tests.sys();
  insert into auth.users (id, email) values ('70000000-0000-0000-0000-000000000001', 'nova@exemplo.com');
  perform tests.login('70000000-0000-0000-0000-000000000001');
  perform tests.expect_error($q$select public.book_appointment('10000000-0000-0000-0000-000000000002',
       '40000000-0000-0000-0000-000000000001', now() + interval '3 days')$q$, 'PROFILE_INCOMPLETE');
end $$;
rollback;

\echo '== Critério 4: saldo de sessões (débito, devolução, perda, renovação)'
begin;
do $$
declare
  v_sub uuid := (select id from public.subscriptions where client_id = '60000000-0000-0000-0000-000000000002');
  v_slot timestamptz;
  r jsonb;
  v_appt uuid;
  q jsonb;
begin
  perform tests.login('60000000-0000-0000-0000-000000000002');  -- Bruna, Essencial (1 sessão)
  q := public.booking_quote('40000000-0000-0000-0000-000000000007');
  perform tests.ok((q ->> 'covered_by_plan')::boolean and (q ->> 'credits_available')::int = 1, 'resumo mostra 1 de 1 sessão disponível');

  v_slot := (select s.starts_at from generate_series(public._today(), public._today() + 15, interval '1 day') d,
             lateral public.get_available_slots('10000000-0000-0000-0000-000000000001', '40000000-0000-0000-0000-000000000007', d::date) s
             where s.starts_at > now() + interval '2 days' order by 1 limit 1);
  r := public.book_appointment('10000000-0000-0000-0000-000000000001', '40000000-0000-0000-0000-000000000007', v_slot);
  v_appt := (r ->> 'id')::uuid;
  perform tests.ok((r ->> 'used_credit')::boolean, 'agendamento consumiu crédito');
  perform tests.ok(r ->> 'status' = 'confirmed', 'assinante é confirmada automaticamente');
  perform tests.ok((r ->> 'deposit_cents')::int = 0, 'assinante não paga sinal');
  perform tests.ok((select count(*) from public.session_credits where subscription_id = v_sub and status = 'available') = 0,
                   'saldo zerado após agendar');
  perform tests.expect_error(format($q$select public.book_appointment('10000000-0000-0000-0000-000000000001',
       '40000000-0000-0000-0000-000000000007', %L)$q$,
       tests.first_slot('10000000-0000-0000-0000-000000000001', '40000000-0000-0000-0000-000000000007',
                        (v_slot at time zone 'America/Sao_Paulo')::date + 1)), 'MIN_INTERVAL');

  -- Cancelar dentro do prazo devolve o crédito
  perform public.cancel_appointment(v_appt, 'Imprevisto');
  perform tests.ok((select status from public.session_credits where subscription_id = v_sub and type = 'maintenance') = 'available',
                   'cancelamento no prazo devolve o crédito');

  -- Cancelar fora do prazo (< 24h) consome o crédito
  r := public.book_appointment('10000000-0000-0000-0000-000000000001', '40000000-0000-0000-0000-000000000007', v_slot);
  v_appt := (r ->> 'id')::uuid;
  perform tests.sys();
  update public.appointments set starts_at = now() + interval '5 hours', ends_at = now() + interval '6 hours 15 min',
         blocked_until = now() + interval '6 hours 30 min' where id = v_appt;
  perform tests.login('60000000-0000-0000-0000-000000000002');
  r := public.cancel_appointment(v_appt, 'Em cima da hora');
  perform tests.ok((r ->> 'late')::boolean and r ->> 'credit' = 'forfeited', 'cancelamento tardio perde a sessão');
  perform tests.sys();
  perform tests.ok((select late_cancel_count from public.profiles where id = '60000000-0000-0000-0000-000000000002') = 1,
                   'contador de cancelamentos tardios incrementado');

  -- Renovação: pagamento confirmado gera novo ciclo; webhook repetido não duplica
  r := public.subscription_payment_confirmed((select id from public.charges where subscription_id = v_sub and status = 'pending'));
  perform tests.ok((r ->> 'renewed')::boolean, 'pagamento renovou o ciclo');
  r := public.subscription_payment_confirmed((select id from public.charges where subscription_id = v_sub and gateway_charge_id like 'sandbox_pay_c_%'));
  perform tests.ok((r ->> 'already_processed')::boolean, 'segunda confirmação da mesma cobrança é ignorada');
  perform tests.ok((select count(*) from public.session_credits where subscription_id = v_sub and status = 'available') = 1,
                   'novo ciclo liberou 1 sessão');
  perform tests.ok((select count(*) from public.transactions t join public.charges c on c.id = t.charge_id
                    where c.subscription_id = v_sub) = 3, 'uma receita recorrente por mensalidade paga (sem duplicar)');
end $$;
rollback;

\echo '== Critério 5: inadimplente não usa créditos'
begin;
do $$
begin
  perform tests.sys();
  -- dá um crédito "esquecido" para a Daniela (em atraso) e tenta usar
  insert into public.session_credits (subscription_id, type, expires_at)
  select id, 'maintenance', now() + interval '10 days' from public.subscriptions where client_id = '60000000-0000-0000-0000-000000000004';
  perform tests.login('60000000-0000-0000-0000-000000000004');
  perform tests.expect_error(format($q$select public.book_appointment('10000000-0000-0000-0000-000000000001',
       '40000000-0000-0000-0000-000000000007', %L)$q$,
       tests.first_slot('10000000-0000-0000-0000-000000000001', '40000000-0000-0000-0000-000000000007')), 'SUBSCRIPTION_NOT_ACTIVE');
  -- Rotina diária suspende após 7 dias de atraso
  perform tests.sys();
  update public.subscriptions set past_due_since = public._today() - 8 where client_id = '60000000-0000-0000-0000-000000000004';
  perform public.run_daily_jobs();
  perform tests.ok((select status from public.subscriptions where client_id = '60000000-0000-0000-0000-000000000004') = 'suspended',
                   'assinatura suspensa após 7 dias de atraso');
end $$;
rollback;

\echo '== Critérios 6 e 7: aprovação em 1 toque; entradas automáticas sem duplicidade'
begin;
do $$
declare
  v_appt uuid := (select id from public.appointments where client_id = '60000000-0000-0000-0000-000000000007' and status = 'pending');
  r jsonb;
begin
  perform tests.login('99999999-0000-0000-0000-000000000001');  -- ADM
  r := public.approve_appointment(v_appt);
  perform tests.ok(r ->> 'status' = 'confirmed', 'ADM aprova com uma chamada');
  perform tests.expect_error(format('select public.approve_appointment(%L)', v_appt), 'INVALID_STATUS');
  perform tests.ok((select deposit_status from public.appointments where id = v_appt) = 'paid', 'sinal marcado como recebido');

  r := public.complete_appointment(v_appt, 'credit');
  perform tests.ok((r ->> 'paid_cents')::int = 12600, 'cobra o restante (R$ 180 − R$ 54 de sinal)');
  perform tests.expect_error(format('select public.complete_appointment(%L)', v_appt), 'INVALID_STATUS');
  perform tests.ok((select count(*) from public.transactions where appointment_id = v_appt) = 2,
                   'exatamente 2 entradas: sinal + restante');
  perform tests.ok((select fee_cents from public.transactions where appointment_id = v_appt and source = 'appointment_payment') = 397,
                   'taxa do crédito à vista (3,15%) calculada');
  perform tests.ok(exists (select 1 from public.notifications_outbox where appointment_id = v_appt and template_key = 'aftercare'),
                   'cuidados pós-aplicação enfileirados');

  perform tests.ok((public.admin_dashboard() ->> 'pending_count')::int = 1, 'dashboard conta 1 pendente restante');
end $$;
rollback;

\echo '== Segurança (RLS): cliente só vê os próprios dados'
begin;
do $$
declare n integer;
begin
  perform tests.login('60000000-0000-0000-0000-000000000006');  -- Fernanda
  perform tests.ok((select count(*) from public.appointments) = (select count(*) from public.appointments where client_id = auth.uid()),
                   'agendamentos: só os dela');
  perform tests.ok((select count(*) from public.appointments) = 4, 'Fernanda vê os 4 agendamentos dela');
  perform tests.ok((select count(*) from public.profiles) = 1, 'perfis: só o dela');
  perform tests.ok((select count(*) from public.transactions) = 0, 'financeiro invisível');
  perform tests.ok((select count(*) from public.anamneses) = 1, 'anamnese: só a dela');
  perform tests.ok((select count(*) from public.schedule_blocks) = 0, 'motivos de bloqueio invisíveis');
  update public.profiles set role = 'admin', tags = '{VIP}', no_show_count = 0, full_name = 'Fernanda Alves Silva' where id = auth.uid();
  perform tests.ok((select role from public.profiles where id = auth.uid()) = 'client', 'não consegue virar ADM');
  perform tests.ok((select full_name from public.profiles where id = auth.uid()) = 'Fernanda Alves Silva', 'consegue editar o próprio nome');
  perform tests.expect_error($q$select public.admin_dashboard()$q$, 'FORBIDDEN');
  perform tests.expect_error($q$select public.approve_appointment(gen_random_uuid())$q$, 'FORBIDDEN');
  update public.session_credits set status = 'available';
  get diagnostics n = row_count;
  perform tests.ok(n = 0, 'update direto em créditos não afeta nenhuma linha');
end $$;
rollback;

begin;
do $$
declare v_cat uuid := (select id from public.finance_categories limit 1);
begin
  perform tests.login('60000000-0000-0000-0000-000000000006');
  perform tests.expect_error(format($q$insert into public.transactions (type, category_id, amount_cents)
       values ('income', %L, 100)$q$, v_cat), 'new row violates row-level security');
  perform tests.expect_error($q$select public.subscription_payment_confirmed(gen_random_uuid())$q$, 'FORBIDDEN');
  perform tests.expect_error($q$select public._create_appointment(auth.uid(), gen_random_uuid(), gen_random_uuid(), now(), true, 'manual', auth.uid())$q$,
       'permission denied');
  perform tests.anon();
  perform tests.ok((select count(*) from public.services) = 11, 'visitante vê o catálogo');
  perform tests.ok((select count(*) from public.profiles) = 0, 'visitante não vê clientes');
end $$;
rollback;

\echo '== Rotina diária é idempotente'
begin;
do $$
declare n1 integer; n2 integer; t1 integer; t2 integer;
begin
  perform tests.sys();
  perform public.run_daily_jobs();
  select count(*) into n1 from public.notifications_outbox;
  select count(*) into t1 from public.transactions;
  perform public.run_daily_jobs();
  select count(*) into n2 from public.notifications_outbox;
  select count(*) into t2 from public.transactions;
  perform tests.ok(n1 = n2 and t1 = t2, format('rodar 2x não duplica mensagens (%s) nem lançamentos (%s)', n1, t1));
  perform tests.ok(exists (select 1 from public.notifications_outbox where template_key = 'birthday') or
                   not exists (select 1 from public.profiles where to_char(birth_date, 'MM-DD') = to_char(public._today(), 'MM-DD')),
                   'aniversariantes do dia recebem mensagem');
end $$;
rollback;

\echo '== Reagendamento pela cliente e pela ADM'
begin;
do $$
declare
  v_appt uuid := (select id from public.appointments where client_id = '60000000-0000-0000-0000-000000000008' and status = 'confirmed');
  v_new timestamptz;
  r jsonb;
begin
  perform tests.login('60000000-0000-0000-0000-000000000008');  -- Helena
  v_new := (select s.starts_at from generate_series(public._today() + 3, public._today() + 15, interval '1 day') d,
            lateral public.get_available_slots('10000000-0000-0000-0000-000000000001', '40000000-0000-0000-0000-000000000001', d::date, v_appt) s
            order by 1 desc limit 1);
  r := public.reschedule_appointment(v_appt, v_new);
  perform tests.ok(r ->> 'status' = 'pending', 'reagendamento da avulsa volta para aprovação');
  perform tests.ok((select starts_at from public.appointments where id = v_appt) = v_new, 'novo horário gravado');
  perform tests.login('99999999-0000-0000-0000-000000000001');
  perform tests.expect_error(format('select public.reschedule_appointment(%L, %L)', v_appt,
       (select starts_at from public.appointments where client_id = '60000000-0000-0000-0000-000000000001' and status = 'confirmed')),
       'SLOT_TAKEN');
end $$;
rollback;

\echo '== Clube online: cancelamento sem multa'
begin;
do $$
declare
  v_sub uuid := (select id from public.subscriptions where client_id = '60000000-0000-0000-0000-000000000001');
  v_new uuid;
  v_charge uuid;
  r jsonb;
begin
  perform tests.sys();
  update public.subscriptions set status = 'active', next_billing_date = public._today() + 10, cancel_at = null where id = v_sub;
  r := public.schedule_subscription_cancel(v_sub, 'teste', 'client', null);
  perform tests.ok(r ->> 'status' = 'scheduled', 'ativa: cancelamento agendado para o fim do mês pago');
  perform tests.ok((select status = 'active' and cancel_at = public._today() + 10 from public.subscriptions where id = v_sub),
                   'continua ativa até o fim do ciclo');
  r := public.schedule_subscription_cancel(v_sub, 'de novo', 'client', null);
  perform tests.ok((select count(*) from public.subscription_events where subscription_id = v_sub and type = 'cancel_scheduled') = 1,
                   'pedir cancelamento 2x não duplica');
  perform tests.ok(public.finish_scheduled_cancellations() = 0, 'antes da data nada é encerrado');
  update public.subscriptions set cancel_at = public._today() where id = v_sub;
  perform tests.ok(public.finish_scheduled_cancellations() = 1, 'na data o cancelamento é encerrado');
  perform tests.ok((select status = 'cancelled' from public.subscriptions where id = v_sub), 'assinatura cancelada');
  perform tests.ok(not exists (select 1 from public.session_credits where subscription_id = v_sub and status = 'available'),
                   'créditos restantes expiram');
  perform tests.ok(exists (select 1 from public.notifications_outbox where template_key = 'club_cancelled'
                           and client_id = '60000000-0000-0000-0000-000000000001'), 'cliente avisada do cancelamento');
  perform tests.ok(public.finish_scheduled_cancellations() = 0, 'rotina idempotente');

  -- Checkout abandonado: cancela na hora, sem mensagem
  insert into public.subscriptions (client_id, plan_id, status, gateway_subscription_id)
  values ('60000000-0000-0000-0000-000000000006', '50000000-0000-0000-0000-000000000001', 'awaiting_payment', 'sub_teste_1')
  returning id into v_new;
  insert into public.charges (client_id, subscription_id, kind, gateway_charge_id, amount_cents, due_date)
  values ('60000000-0000-0000-0000-000000000006', v_new, 'subscription', 'pay_teste_1', 11900, public._today())
  returning id into v_charge;
  r := public.schedule_subscription_cancel(v_new, 'Checkout refeito', 'client', null);
  perform tests.ok(r ->> 'status' = 'cancelled', 'aguardando pagamento: cancela na hora');
  perform tests.ok((select status = 'cancelled' from public.charges where id = v_charge), 'cobrança em aberto cancelada');
  perform tests.ok(not exists (select 1 from public.notifications_outbox where template_key = 'club_cancelled'
                               and client_id = '60000000-0000-0000-0000-000000000006'), 'desistência no checkout não gera mensagem');

  -- Novo checkout + confirmação pelo webhook (sem usuário logado = gateway)
  insert into public.subscriptions (client_id, plan_id, status, gateway_subscription_id)
  values ('60000000-0000-0000-0000-000000000006', '50000000-0000-0000-0000-000000000001', 'awaiting_payment', 'sub_teste_2')
  returning id into v_new;
  insert into public.charges (client_id, subscription_id, kind, gateway_charge_id, amount_cents, due_date)
  values ('60000000-0000-0000-0000-000000000006', v_new, 'subscription', 'pay_teste_2', 11900, public._today())
  returning id into v_charge;
  r := public.subscription_payment_confirmed(v_charge, now(), 11400, 'gateway_card');
  perform tests.ok((select status = 'active' and commitment_ends_at = next_billing_date - interval '1 month'
                    from public.subscriptions where id = v_new) is not null, 'pagamento ativa a assinatura');
  perform tests.ok((select status from public.subscriptions where id = v_new) = 'active', 'assinatura ativa após o pagamento');
  perform tests.ok((select count(*) from public.session_credits where subscription_id = v_new and status = 'available') = 1,
                   'sessões do mês liberadas');
  perform tests.ok((select fee_cents from public.transactions where charge_id = v_charge) = 500, 'taxa do gateway registrada');
end $$;
rollback;

\echo '== Funções do Clube só pelo servidor'
begin;
do $$
begin
  perform tests.login('60000000-0000-0000-0000-000000000001');
  perform tests.expect_error(format('select public.schedule_subscription_cancel(%L)',
       (select id from public.subscriptions limit 1)), 'permission denied');
  perform tests.expect_error('select public.finish_scheduled_cancellations()', 'permission denied');
end $$;
rollback;
\echo 'fim'
