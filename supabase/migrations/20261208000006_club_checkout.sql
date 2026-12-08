-- =============================================================================
-- Fase 2 — contratação online do Clube (Asaas): mensal, sem fidelidade e sem multa.
-- =============================================================================

-- Cancelamento agendado: a cliente cancela, a cobrança recorrente para na hora e as
-- sessões já pagas valem até o fim do ciclo em andamento (cancel_at).
alter table public.subscriptions add column if not exists cancel_at date;

-- Regras comerciais escolhidas pelo estúdio: só mensal, sem fidelidade, sem multa.
update public.plans set
  quarterly_discount_pct = null,
  semiannual_discount_pct = null,
  min_commitment_months = 0,
  early_cancel_fee_mode = 'none',
  early_cancel_fee_base_cents = 0;
update public.subscriptions set commitment_ends_at = null where commitment_ends_at is not null;

-- Termos do Clube: troca a cláusula de fidelidade (nova versão só se o texto mudar)
update public.studio_settings set
  club_terms_text = replace(replace(club_terms_text,
    '1. A assinatura é renovada automaticamente a cada ciclo, na forma de pagamento escolhida.',
    '1. A assinatura é mensal e renovada automaticamente todo mês, no cartão de crédito ou no Pix.'),
    '6. Cancelamento antes da fidelidade mínima gera multa proporcional aos meses restantes.',
    '6. Não há fidelidade nem multa: a assinatura pode ser cancelada a qualquer momento em Minha conta → Assinatura. As sessões já pagas continuam valendo até o fim do mês em andamento.'),
  club_terms_version = club_terms_version + 1
where club_terms_text like '%fidelidade mínima gera multa%';

-- -----------------------------------------------------------------------------
-- Cancelar assinatura (cliente, ADM ou o próprio Asaas).
--  * aguardando 1º pagamento, em atraso ou suspensa → cancela na hora;
--  * ativa → agenda para o fim do ciclo pago (cancel_at = próxima cobrança).
-- Chamada só pelo servidor (service role), depois de checar quem pediu.
-- -----------------------------------------------------------------------------
create or replace function public.schedule_subscription_cancel(
  p_subscription_id uuid, p_reason text default null, p_actor_kind text default 'client', p_actor_id uuid default null
) returns jsonb language plpgsql security definer set search_path = public as $$
declare
  su subscriptions;
  v_today date := public._today();
begin
  select * into su from subscriptions where id = p_subscription_id for update;
  if not found then perform public._fail('NOT_FOUND', 'Assinatura não encontrada.'); end if;
  if su.status = 'cancelled' then
    return jsonb_build_object('status', 'cancelled', 'already', true);
  end if;

  if su.status = 'active' and su.next_billing_date is not null and su.next_billing_date > v_today then
    if su.cancel_at is null then
      update subscriptions set cancel_at = su.next_billing_date, cancel_reason = coalesce(p_reason, cancel_reason)
      where id = su.id;
      update charges set status = 'cancelled'
      where subscription_id = su.id and status in ('pending', 'overdue', 'failed') and due_date >= su.next_billing_date;
      insert into subscription_events (subscription_id, type, data, actor_kind, actor_id)
      values (su.id, 'cancel_scheduled', jsonb_build_object('cancel_at', su.next_billing_date, 'reason', p_reason),
              p_actor_kind, p_actor_id);
    end if;
    return jsonb_build_object('status', 'scheduled', 'cancel_at', coalesce(su.cancel_at, su.next_billing_date));
  end if;

  perform public._close_subscription(su.id, coalesce(p_reason, 'Cancelada'), p_actor_kind, p_actor_id);
  return jsonb_build_object('status', 'cancelled');
end $$;

-- Encerra de fato: libera créditos e horários futuros, cancela cobranças em aberto
create or replace function public._close_subscription(
  p_subscription_id uuid, p_reason text, p_actor_kind text default 'system', p_actor_id uuid default null
) returns void language plpgsql security definer set search_path = public as $$
declare
  su subscriptions;
begin
  update subscriptions set status = 'cancelled', cancelled_at = now(), cancel_at = null,
         cancel_reason = coalesce(cancel_reason, p_reason)
  where id = p_subscription_id and status <> 'cancelled'
  returning * into su;
  if not found then return; end if;
  update session_credits set status = 'expired', appointment_id = null
  where subscription_id = su.id and status = 'available';
  update charges set status = 'cancelled'
  where subscription_id = su.id and status in ('pending', 'overdue', 'failed');
  insert into subscription_events (subscription_id, type, data, actor_kind, actor_id)
  values (su.id, 'cancelled', jsonb_build_object('reason', p_reason), p_actor_kind, p_actor_id);
  -- só avisa quem chegou a ser assinante (desistência no checkout não gera mensagem)
  if su.started_at is not null then
    perform public._enqueue('club_cancelled', su.client_id, '{}', null, now(), 'subcancel:' || su.id);
  end if;
end $$;

-- Rotina diária: encerra os cancelamentos agendados cujo ciclo terminou
create or replace function public.finish_scheduled_cancellations() returns integer
language plpgsql security definer set search_path = public as $$
declare
  r record;
  n integer := 0;
begin
  for r in select id from subscriptions where status <> 'cancelled' and cancel_at is not null and cancel_at <= public._today() loop
    perform public._close_subscription(r.id, 'Cancelada pela cliente', 'system');
    n := n + 1;
  end loop;
  return n;
end $$;

revoke all on function public.schedule_subscription_cancel(uuid, text, text, uuid) from public, anon, authenticated;
revoke all on function public._close_subscription(uuid, text, text, uuid) from public, anon, authenticated;
revoke all on function public.finish_scheduled_cancellations() from public, anon, authenticated;
grant execute on function public.schedule_subscription_cancel(uuid, text, text, uuid) to service_role;
grant execute on function public._close_subscription(uuid, text, text, uuid) to service_role;
grant execute on function public.finish_scheduled_cancellations() to service_role;

do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('lash-finish-cancellations', '30 9 * * *', 'select public.finish_scheduled_cancellations()');
  end if;
end $$;
