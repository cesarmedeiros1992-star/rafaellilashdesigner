-- =============================================================================
-- Funções de negócio
-- -----------------------------------------------------------------------------
-- Funções com prefixo "_" são internas: não ficam expostas na API.
-- As públicas são SECURITY DEFINER e checam quem está chamando (auth.uid()).
-- Erros de negócio: RAISE com message = CÓDIGO e hint = texto para a cliente.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Helpers
-- -----------------------------------------------------------------------------
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and role = 'admin' and deleted_at is null)
$$;

create or replace function public.is_staff() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and role in ('admin', 'professional') and deleted_at is null)
$$;

create or replace function public._settings() returns public.studio_settings
language sql stable security definer set search_path = public as $$
  select * from studio_settings where id = 1
$$;

-- "Hoje" no fuso do studio
create or replace function public._today() returns date
language sql stable as $$
  select (now() at time zone 'America/Sao_Paulo')::date
$$;

create or replace function public._fail(p_code text, p_hint text) returns void
language plpgsql as $$
begin
  raise exception using errcode = 'P0001', message = p_code, hint = p_hint;
end $$;

create or replace function public._require_admin() returns void
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then
    perform public._fail('FORBIDDEN', 'Acesso restrito à administração.');
  end if;
end $$;

create or replace function public._category(p_key text) returns uuid
language sql stable security definer set search_path = public as $$
  select id from finance_categories where system_key = p_key
$$;

-- Taxa da maquininha/gateway para uma forma de pagamento
create or replace function public._fee_for(p_method public.payment_method, p_installments integer, p_amount integer)
returns integer language sql stable security definer set search_path = public as $$
  select coalesce((
    select round(p_amount * f.fee_pct / 100.0)::int + f.fee_fixed_cents
    from payment_method_fees f
    where f.method = p_method and f.installments = greatest(coalesce(p_installments, 1), 1)
  ), 0)
$$;

-- Formatação para mensagens
create or replace function public._brl(p_cents integer) returns text
language sql immutable as $$
  select 'R$ ' || replace(replace(replace(to_char(p_cents / 100.0, 'FM999G999G990D00'), ',', '#'), '.', ','), '#', '.')
$$;

create or replace function public._fmt_date(p_ts timestamptz) returns text
language sql stable as $$ select to_char(p_ts at time zone 'America/Sao_Paulo', 'DD/MM/YYYY') $$;

create or replace function public._fmt_time(p_ts timestamptz) returns text
language sql stable as $$ select to_char(p_ts at time zone 'America/Sao_Paulo', 'HH24:MI') $$;

-- -----------------------------------------------------------------------------
-- Novo usuário → perfil
-- -----------------------------------------------------------------------------
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_role public.user_role := 'client';
  v_meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
begin
  select role into v_role from staff_invites where email = lower(new.email);
  v_role := coalesce(v_role, 'client');

  insert into profiles (id, role, email, full_name, whatsapp)
  values (new.id, v_role, lower(new.email), nullif(v_meta ->> 'full_name', ''), nullif(v_meta ->> 'whatsapp', ''))
  on conflict (id) do nothing;

  -- A primeira administradora assume a profissional cadastrada no seed
  if v_role in ('admin', 'professional') then
    update professionals set profile_id = new.id
    where id = (select id from professionals where profile_id is null order by created_at limit 1);
  end if;
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Impede que a cliente altere, pela API, colunas que só a ADM ou o sistema mudam
-- (sem SECURITY DEFINER de propósito: current_user precisa ser quem chamou a API)
create or replace function public._guard_profile_columns() returns trigger
language plpgsql set search_path = public as $$
begin
  if current_user in ('authenticated', 'anon') and not public.is_admin() then
    new.role                 := old.role;
    new.email                := old.email;
    new.tags                 := old.tags;
    new.admin_notes          := old.admin_notes;
    new.no_show_count        := old.no_show_count;
    new.late_cancel_count    := old.late_cancel_count;
    new.gateway_customer_id  := old.gateway_customer_id;
    new.referral_code        := old.referral_code;
    new.referred_by          := old.referred_by;
    new.profile_completed_at := old.profile_completed_at;
    new.deleted_at           := old.deleted_at;
    new.cpf                  := old.cpf;
  end if;
  return new;
end $$;
create trigger trg_profiles_guard before update on public.profiles
  for each row execute function public._guard_profile_columns();

-- -----------------------------------------------------------------------------
-- Consentimentos (chamadas pelo servidor com a service role, que informa IP e navegador)
-- -----------------------------------------------------------------------------
create or replace function public.complete_profile(
  p_client_id uuid, p_full_name text, p_whatsapp text, p_birth_date date,
  p_marketing boolean, p_ip inet, p_user_agent text, p_referral_code text default null
) returns void language plpgsql security definer set search_path = public as $$
declare
  s studio_settings := public._settings();
  v_referrer uuid;
begin
  if coalesce(length(trim(p_full_name)), 0) < 3 then perform public._fail('INVALID_NAME', 'Informe o nome completo.'); end if;
  if p_whatsapp !~ '^\+55[1-9][0-9]9[0-9]{8}$' then perform public._fail('INVALID_WHATSAPP', 'WhatsApp inválido.'); end if;
  if p_birth_date is null or p_birth_date > current_date - interval '10 years' or p_birth_date < date '1900-01-01' then
    perform public._fail('INVALID_BIRTH_DATE', 'Data de aniversário inválida.');
  end if;

  if p_referral_code is not null then
    select id into v_referrer from profiles where referral_code = upper(p_referral_code) and id <> p_client_id;
  end if;

  update profiles set
    full_name = trim(p_full_name), whatsapp = p_whatsapp, birth_date = p_birth_date,
    marketing_opt_in = coalesce(p_marketing, false),
    referred_by = coalesce(referred_by, v_referrer),
    profile_completed_at = coalesce(profile_completed_at, now())
  where id = p_client_id;
  if not found then perform public._fail('NOT_FOUND', 'Perfil não encontrado.'); end if;

  insert into consents (client_id, type, version, ip, user_agent)
  values (p_client_id, 'lgpd', s.privacy_policy_version, p_ip, p_user_agent);
  if p_marketing then
    insert into consents (client_id, type, version, ip, user_agent)
    values (p_client_id, 'marketing', 1, p_ip, p_user_agent);
  end if;
  if v_referrer is not null then
    insert into referrals (referrer_id, referred_id) values (v_referrer, p_client_id) on conflict do nothing;
  end if;
end $$;

create or replace function public.submit_anamnesis(p_client_id uuid, p_answers jsonb, p_ip inet, p_user_agent text)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  s studio_settings := public._settings();
  v_consent uuid;
  v_id uuid;
begin
  if not coalesce((p_answers ->> 'accept_term')::boolean, false) then
    perform public._fail('TERM_REQUIRED', 'É preciso aceitar o termo de consentimento.');
  end if;
  insert into consents (client_id, type, version, ip, user_agent)
  values (p_client_id, 'anamnesis_term', s.anamnesis_term_version, p_ip, p_user_agent)
  returning id into v_consent;

  insert into anamneses (client_id, allergy_cyanoacrylate, allergy_latex, allergy_tape, allergy_other,
    eye_sensitivity, contact_lenses, recent_eye_surgery, eye_infection, pregnant_or_breastfeeding,
    eye_drops_or_medication, rubs_eyes, sleep_position, notes, consent_id)
  values (p_client_id,
    coalesce((p_answers ->> 'allergy_cyanoacrylate')::boolean, false),
    coalesce((p_answers ->> 'allergy_latex')::boolean, false),
    coalesce((p_answers ->> 'allergy_tape')::boolean, false),
    nullif(p_answers ->> 'allergy_other', ''),
    coalesce((p_answers ->> 'eye_sensitivity')::boolean, false),
    coalesce((p_answers ->> 'contact_lenses')::boolean, false),
    coalesce((p_answers ->> 'recent_eye_surgery')::boolean, false),
    coalesce((p_answers ->> 'eye_infection')::boolean, false),
    coalesce((p_answers ->> 'pregnant_or_breastfeeding')::boolean, false),
    nullif(p_answers ->> 'eye_drops_or_medication', ''),
    coalesce((p_answers ->> 'rubs_eyes')::boolean, false),
    nullif(p_answers ->> 'sleep_position', ''),
    nullif(p_answers ->> 'notes', ''),
    v_consent)
  returning id into v_id;
  return v_id;
end $$;

-- -----------------------------------------------------------------------------
-- Mensagens: renderização de modelos e fila
-- -----------------------------------------------------------------------------
create or replace function public._render(p_text text, p_vars jsonb) returns text
language plpgsql immutable as $$
declare
  k text; v text; r text := p_text;
begin
  for k, v in select key, value from jsonb_each_text(coalesce(p_vars, '{}'::jsonb)) loop
    r := replace(r, '{' || k || '}', coalesce(v, ''));
  end loop;
  return r;
end $$;

-- Variáveis padrão de um agendamento
create or replace function public._appointment_vars(p_appointment uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'nome', split_part(coalesce(p.full_name, ''), ' ', 1),
    'nome_completo', p.full_name,
    'data', public._fmt_date(a.starts_at),
    'hora', public._fmt_time(a.starts_at),
    'local', l.name || ' — ' || l.neighborhood || ', ' || l.city,
    'endereco', coalesce(l.address, ''),
    'servico', sv.name,
    'valor', public._brl(a.price_cents - a.discount_cents),
    'sinal', public._brl(a.deposit_cents),
    'chave_pix', coalesce(st.pix_key, ''),
    'link', st.site_url || '/minha-conta',
    'link_agendar', st.site_url || '/agendar',
    'link_cuidados', st.site_url || '/cuidados',
    'studio', st.studio_name
  )
  from appointments a
  join profiles p on p.id = a.client_id
  join locations l on l.id = a.location_id
  join services sv on sv.id = a.service_id
  cross join studio_settings st
  where a.id = p_appointment
$$;

-- Enfileira uma mensagem (WhatsApp vai para a fila "toque para enviar" da ADM)
create or replace function public._enqueue(
  p_template text, p_client uuid, p_vars jsonb default '{}',
  p_appointment uuid default null, p_when timestamptz default now(), p_dedupe text default null
) returns void language plpgsql security definer set search_path = public as $$
declare
  t message_templates;
  p profiles;
  st studio_settings := public._settings();
  v_vars jsonb;
  ch public.notification_channel;
begin
  select * into t from message_templates where key = p_template and active;
  if not found then return; end if;
  select * into p from profiles where id = p_client and deleted_at is null;
  if not found then return; end if;
  if t.is_marketing and not p.marketing_opt_in then return; end if;

  v_vars := jsonb_build_object('nome', split_part(coalesce(p.full_name, ''), ' ', 1),
                               'nome_completo', p.full_name,
                               'studio', st.studio_name,
                               'link', st.site_url || '/minha-conta',
                               'link_agendar', st.site_url || '/agendar')
            || coalesce(case when p_appointment is not null then public._appointment_vars(p_appointment) end, '{}'::jsonb)
            || coalesce(p_vars, '{}'::jsonb);

  foreach ch in array t.channels loop
    if ch = 'whatsapp' and p.whatsapp is null then continue; end if;
    insert into notifications_outbox (client_id, template_key, channel, to_address, subject, body,
                                      appointment_id, scheduled_for, status, dedupe_key)
    values (p_client, t.key, ch,
            case ch when 'whatsapp' then p.whatsapp else p.email end,
            public._render(t.subject, v_vars),
            public._render(t.body, v_vars),
            p_appointment, p_when,
            case ch when 'whatsapp' then 'awaiting_click'::notification_status else 'pending'::notification_status end,
            case when p_dedupe is null then null else p_dedupe || ':' || ch end)
    on conflict (dedupe_key) do nothing;
  end loop;
end $$;

-- -----------------------------------------------------------------------------
-- Assinatura: consultas
-- -----------------------------------------------------------------------------
create or replace function public._live_subscription(p_client uuid) returns public.subscriptions
language sql stable security definer set search_path = public as $$
  select * from subscriptions where client_id = p_client and status <> 'cancelled' limit 1
$$;

create or replace function public._has_active_subscription(p_client uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from subscriptions where client_id = p_client and status = 'active')
$$;

-- -----------------------------------------------------------------------------
-- Preço de um serviço para a cliente (manutenção varia conforme os dias)
-- -----------------------------------------------------------------------------
create or replace function public._days_since_last_lash(p_client uuid, p_at timestamptz) returns integer
language sql stable security definer set search_path = public as $$
  select (p_at at time zone 'America/Sao_Paulo')::date - max(a.starts_at at time zone 'America/Sao_Paulo')::date
  from appointments a join services s on s.id = a.service_id
  where a.client_id = p_client and a.status = 'done' and s.kind in ('application', 'maintenance')
    and a.starts_at < p_at
$$;

create or replace function public._service_price(p_client uuid, p_service uuid, p_at timestamptz) returns integer
language plpgsql stable security definer set search_path = public as $$
declare
  v_base integer; v_days integer; v_tier integer;
begin
  select price_cents into v_base from services where id = p_service;
  if p_client is null then return v_base; end if;
  v_days := public._days_since_last_lash(p_client, p_at);
  if v_days is null then return v_base; end if;
  select price_cents into v_tier from service_price_tiers
  where service_id = p_service and max_days >= v_days order by max_days limit 1;
  return coalesce(v_tier, v_base);
end $$;

-- -----------------------------------------------------------------------------
-- HORÁRIOS DISPONÍVEIS
-- expediente − bloqueios − agendamentos ativos (com intervalo) − faixas reservadas
-- (se não assinante), dentro da antecedência mínima/máxima. Só retorna horários em
-- que o serviço inteiro cabe no expediente.
-- -----------------------------------------------------------------------------
create or replace function public._available_slots(
  p_client uuid, p_location uuid, p_service uuid, p_date date,
  p_ignore_appointment uuid default null, p_enforce_window boolean default true
) returns table (starts_at timestamptz, ends_at timestamptz, professional_id uuid)
language plpgsql stable security definer set search_path = public as $$
declare
  s studio_settings := public._settings();
  v_service services;
  v_buffer integer;
  v_is_sub boolean;
  v_max_days integer;
  v_today date := public._today();
  v_dur interval;
  v_blk interval;
begin
  select * into v_service from services where id = p_service and active;
  if not found then return; end if;
  if not exists (select 1 from service_locations sl where sl.service_id = p_service and sl.location_id = p_location) then return; end if;
  if not exists (select 1 from locations l where l.id = p_location and l.active) then return; end if;

  v_buffer := coalesce(v_service.buffer_after_min, s.default_buffer_min);
  v_dur := make_interval(mins => v_service.duration_min);
  v_blk := make_interval(mins => v_service.duration_min + v_buffer);
  v_is_sub := p_client is not null and public._has_active_subscription(p_client);

  if p_enforce_window then
    if v_is_sub then
      select coalesce(max(pl.priority_advance_days), s.max_advance_days_subscriber) into v_max_days
      from subscriptions su join plans pl on pl.id = su.plan_id
      where su.client_id = p_client and su.status = 'active';
    else
      v_max_days := s.max_advance_days_regular;
    end if;
    if p_date < v_today or p_date > v_today + v_max_days then return; end if;
  end if;

  return query
  with wh as (
    select w.professional_id,
           ((p_date + w.start_time) at time zone s.timezone) as ws,
           ((p_date + w.end_time)   at time zone s.timezone) as we
    from working_hours w
    join professionals pr on pr.id = w.professional_id and pr.active
    where w.location_id = p_location and w.weekday = extract(dow from p_date)
  ), cand as (
    select wh.professional_id, g as st, g + v_dur as en, g + v_blk as bl
    from wh, generate_series(wh.ws, wh.we - v_dur, make_interval(mins => s.slot_step_min)) g
  )
  select distinct on (c.st) c.st, c.en, c.professional_id
  from cand c
  where (not p_enforce_window or c.st >= now() + make_interval(hours => s.min_advance_hours))
    and not exists (
      select 1 from appointments a
      where a.professional_id = c.professional_id
        and a.status in ('pending', 'confirmed')
        and (p_ignore_appointment is null or a.id <> p_ignore_appointment)
        and tstzrange(a.starts_at, a.blocked_until, '[)') && tstzrange(c.st, c.bl, '[)'))
    and not exists (
      select 1 from schedule_blocks b
      where b.professional_id = c.professional_id
        and (b.location_id is null or b.location_id = p_location)
        and tstzrange(b.starts_at, b.ends_at, '[)') && tstzrange(c.st, c.en, '[)'))
    and (v_is_sub or not exists (
      select 1 from reserved_windows r
      where r.professional_id = c.professional_id
        and (r.location_id is null or r.location_id = p_location)
        and (r.weekday = extract(dow from p_date) or r.specific_date = p_date)
        and tstzrange((p_date + r.start_time) at time zone s.timezone,
                      (p_date + r.end_time) at time zone s.timezone, '[)') && tstzrange(c.st, c.en, '[)')))
  order by c.st, c.professional_id;
end $$;

-- API: horários de um dia (cliente logada ou visitante)
create or replace function public.get_available_slots(
  p_location uuid, p_service uuid, p_date date, p_ignore_appointment uuid default null
) returns table (starts_at timestamptz, ends_at timestamptz)
language sql stable security definer set search_path = public as $$
  select s.starts_at, s.ends_at
  from public._available_slots(auth.uid(), p_location, p_service, p_date, p_ignore_appointment, true) s
$$;

-- API: quais dias têm pelo menos um horário (para o calendário do agendamento)
create or replace function public.get_available_days(p_location uuid, p_service uuid, p_from date, p_to date)
returns table (day date, slots integer)
language sql stable security definer set search_path = public as $$
  select d::date, (select count(*)::int from public._available_slots(auth.uid(), p_location, p_service, d::date, null, true))
  from generate_series(p_from, least(p_to, p_from + 62), interval '1 day') d
$$;

-- -----------------------------------------------------------------------------
-- RESUMO PARA A CLIENTE ANTES DE AGENDAR (preço, sinal, créditos, avisos)
-- -----------------------------------------------------------------------------
create or replace function public.booking_quote(p_service uuid, p_starts_at timestamptz default now())
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  s studio_settings := public._settings();
  v_client uuid := auth.uid();
  v_service services;
  v_sub subscriptions;
  v_plan plans;
  v_ps plan_services;
  v_price integer;
  v_discount integer := 0;
  v_days integer;
  v_available integer := 0;
  v_total_cycle integer := 0;
  v_covered boolean := false;
begin
  select * into v_service from services where id = p_service;
  if not found then perform public._fail('NOT_FOUND', 'Serviço não encontrado.'); end if;
  v_price := public._service_price(v_client, p_service, p_starts_at);
  v_days := case when v_client is null then null else public._days_since_last_lash(v_client, p_starts_at) end;

  if v_client is not null then
    v_sub := public._live_subscription(v_client);
    if v_sub.id is not null then
      select * into v_plan from plans where id = v_sub.plan_id;
      select * into v_ps from plan_services where plan_id = v_plan.id and service_id = p_service;
      v_covered := v_ps.plan_id is not null;
      if v_covered then
        select count(*) filter (where status = 'available' and expires_at > now()),
               count(*) filter (where status in ('available', 'reserved', 'used'))
          into v_available, v_total_cycle
        from session_credits c
        where c.subscription_id = v_sub.id and c.type = v_ps.credit_type
          and (c.expires_at > now() or c.status = 'reserved');
      end if;
      if v_sub.status = 'active' and not v_covered then
        v_discount := round(v_price * v_plan.outside_discount_pct / 100.0);
      end if;
    end if;
  end if;

  return jsonb_build_object(
    'price_cents', v_price,
    'discount_cents', v_discount,
    'deposit_cents', case when s.deposit_enabled and not (v_covered and v_sub.status = 'active')
                          then round((v_price - v_discount) * s.deposit_percent / 100.0)::int else 0 end,
    'deposit_percent', s.deposit_percent,
    'deposit_enabled', s.deposit_enabled,
    'days_since_last', v_days,
    'needs_new_application', v_service.kind = 'maintenance' and (v_days is null or v_days > s.maintenance_max_days),
    'maintenance_max_days', s.maintenance_max_days,
    'subscription_status', v_sub.status,
    'plan_name', v_plan.name,
    'covered_by_plan', v_covered,
    'credits_available', v_available,
    'credits_total', v_total_cycle,
    'cancel_window_hours', s.cancel_window_hours,
    'cancellation_policy', s.cancellation_policy_text,
    'pix_key', s.pix_key
  );
end $$;

-- -----------------------------------------------------------------------------
-- CRIAÇÃO DE AGENDAMENTO (núcleo transacional)
-- -----------------------------------------------------------------------------
create or replace function public._create_appointment(
  p_client uuid, p_location uuid, p_service uuid, p_starts_at timestamptz,
  p_use_credit boolean, p_source public.appointment_source, p_actor uuid,
  p_notes text default null, p_status public.appointment_status default null
) returns jsonb language plpgsql security definer set search_path = public as $$
declare
  s studio_settings := public._settings();
  v_service services;
  v_prof uuid;
  v_sub subscriptions;
  v_plan plans;
  v_ps plan_services;
  v_credit session_credits;
  v_price integer;
  v_discount integer := 0;
  v_deposit integer := 0;
  v_deposit_status public.deposit_status := 'not_required';
  v_status public.appointment_status;
  v_buffer integer;
  v_ends timestamptz;
  v_blocked timestamptz;
  v_id uuid;
  v_local_date date := (p_starts_at at time zone s.timezone)::date;
begin
  select * into v_service from services where id = p_service and active;
  if not found then perform public._fail('SERVICE_UNAVAILABLE', 'Serviço indisponível.'); end if;
  v_buffer := coalesce(v_service.buffer_after_min, s.default_buffer_min);
  v_ends := p_starts_at + make_interval(mins => v_service.duration_min);
  v_blocked := v_ends + make_interval(mins => v_buffer);

  if p_source = 'online' then
    -- Revalida o horário com todas as regras (expediente, bloqueios, antecedência, reservas)
    select sl.professional_id into v_prof
    from public._available_slots(p_client, p_location, p_service, v_local_date, null, true) sl
    where sl.starts_at = p_starts_at limit 1;
    if v_prof is null then
      perform public._fail('SLOT_UNAVAILABLE', 'Esse horário não está mais disponível. Escolha outro.');
    end if;
  else
    -- Agendamento manual da ADM: pode encaixar fora do expediente; a sobreposição continua proibida
    select w.professional_id into v_prof from working_hours w
    where w.location_id = p_location and w.weekday = extract(dow from v_local_date) limit 1;
    v_prof := coalesce(v_prof, (select id from professionals where active order by created_at limit 1));
  end if;

  -- Trava a assinatura da cliente: duas reservas simultâneas não usam o mesmo crédito
  select * into v_sub from subscriptions where client_id = p_client and status <> 'cancelled' for update;
  if found then
    select * into v_plan from plans where id = v_sub.plan_id;
    select * into v_ps from plan_services where plan_id = v_plan.id and service_id = p_service;
  end if;

  v_price := public._service_price(p_client, p_service, p_starts_at);

  if v_ps.plan_id is not null and p_use_credit then
    if v_sub.status <> 'active' then
      perform public._fail('SUBSCRIPTION_NOT_ACTIVE',
        'Sua assinatura está com pagamento pendente. Regularize para usar suas sessões.');
    end if;
    if exists (select 1 from plan_locations where plan_id = v_plan.id)
       and not exists (select 1 from plan_locations where plan_id = v_plan.id and location_id = p_location) then
      perform public._fail('PLAN_NOT_VALID_HERE', 'Seu plano não vale neste local.');
    end if;
    if v_plan.min_days_between_sessions > 0 and exists (
      select 1 from session_credits c join appointments a on a.id = c.appointment_id
      where c.subscription_id = v_sub.id and c.type = v_ps.credit_type
        and a.status in ('pending', 'confirmed', 'done')
        and abs(extract(epoch from (a.starts_at - p_starts_at))) < v_plan.min_days_between_sessions * 86400
    ) then
      perform public._fail('MIN_INTERVAL',
        format('Pelo seu plano, as sessões precisam ter pelo menos %s dias de intervalo.', v_plan.min_days_between_sessions));
    end if;

    select * into v_credit from session_credits c
    where c.subscription_id = v_sub.id and c.status = 'available' and c.type = v_ps.credit_type
      and c.expires_at > p_starts_at
    order by c.expires_at, c.created_at
    limit 1
    for update;
    if not found then
      perform public._fail('NO_CREDITS', 'Você não tem sessões disponíveis para essa data. Os créditos do próximo ciclo são liberados quando a mensalidade é paga.');
    end if;

    v_discount := v_price;  -- coberto pelo plano
    v_status := coalesce(p_status, case when s.auto_confirm_subscribers or p_source = 'manual'
                                        then 'confirmed'::appointment_status else 'pending'::appointment_status end);
  else
    if v_sub.status = 'active' then
      v_discount := round(v_price * v_plan.outside_discount_pct / 100.0);
    end if;
    if p_source = 'online' and s.deposit_enabled and s.deposit_percent > 0 and v_price - v_discount > 0 then
      v_deposit := round((v_price - v_discount) * s.deposit_percent / 100.0);
      v_deposit_status := 'awaiting';
    end if;
    v_status := coalesce(p_status, case when p_source = 'manual' then 'confirmed'::appointment_status else 'pending'::appointment_status end);
  end if;

  begin
    insert into appointments (client_id, professional_id, location_id, service_id, starts_at, ends_at, blocked_until,
                              status, source, price_cents, discount_cents, deposit_cents, deposit_status,
                              subscription_id, client_notes, created_by)
    values (p_client, v_prof, p_location, p_service, p_starts_at, v_ends, v_blocked,
            v_status, p_source, v_price, v_discount, v_deposit, v_deposit_status,
            case when v_credit.id is not null then v_sub.id end, nullif(trim(p_notes), ''), p_actor)
    returning id into v_id;
  exception when exclusion_violation then
    perform public._fail('SLOT_TAKEN', 'Esse horário acabou de ser reservado por outra cliente. Escolha outro.');
  end;

  if v_credit.id is not null then
    update session_credits set status = 'reserved', appointment_id = v_id where id = v_credit.id;
  end if;

  insert into appointment_status_history (appointment_id, from_status, to_status, actor_id, note)
  values (v_id, null, v_status, p_actor, p_source::text);

  perform public._enqueue(case when v_status = 'confirmed' then 'appointment_confirmed' else 'appointment_received' end,
                          p_client, '{}', v_id, now(), 'created:' || v_id);

  return jsonb_build_object('id', v_id, 'status', v_status, 'price_cents', v_price, 'discount_cents', v_discount,
                            'deposit_cents', v_deposit, 'used_credit', v_credit.id is not null);
end $$;

-- API: cliente agenda para si mesma
create or replace function public.book_appointment(
  p_location uuid, p_service uuid, p_starts_at timestamptz, p_use_credit boolean default true, p_notes text default null
) returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_client uuid := auth.uid();
  p profiles;
  s studio_settings := public._settings();
begin
  if v_client is null then perform public._fail('AUTH_REQUIRED', 'Entre na sua conta para agendar.'); end if;
  select * into p from profiles where id = v_client and deleted_at is null;
  if p.profile_completed_at is null then
    perform public._fail('PROFILE_INCOMPLETE', 'Complete seu cadastro para agendar.');
  end if;
  if (select count(*) from appointments where client_id = v_client and status = 'pending' and starts_at > now())
     >= s.max_pending_per_client then
    perform public._fail('TOO_MANY_PENDING', 'Você já tem agendamentos aguardando aprovação.');
  end if;
  return public._create_appointment(v_client, p_location, p_service, p_starts_at, p_use_credit, 'online', v_client, p_notes);
end $$;

-- API: ADM cria agendamento manual (cliente que marcou pelo WhatsApp/Instagram)
create or replace function public.admin_create_appointment(
  p_client uuid, p_location uuid, p_service uuid, p_starts_at timestamptz,
  p_use_credit boolean default true, p_notes text default null
) returns jsonb language plpgsql security definer set search_path = public as $$
begin
  perform public._require_admin();
  return public._create_appointment(p_client, p_location, p_service, p_starts_at, p_use_credit, 'manual', auth.uid(), p_notes);
end $$;

-- -----------------------------------------------------------------------------
-- CANCELAMENTO / RECUSA
-- -----------------------------------------------------------------------------
create or replace function public._cancel_appointment(
  p_id uuid, p_actor uuid, p_reason text, p_forfeit boolean, p_template text
) returns jsonb language plpgsql security definer set search_path = public as $$
declare
  a appointments;
  c session_credits;
  v_credit_result text := null;
begin
  select * into a from appointments where id = p_id for update;
  if a.status not in ('pending', 'confirmed') then
    perform public._fail('INVALID_STATUS', 'Este agendamento não pode mais ser cancelado.');
  end if;

  update appointments set status = 'cancelled', cancelled_at = now(), cancelled_by = p_actor,
         cancel_reason = nullif(trim(p_reason), ''), late_cancel = p_forfeit,
         deposit_status = case
           when deposit_status = 'paid' and p_forfeit then 'forfeited'::deposit_status
           when deposit_status = 'paid' then 'refunded'::deposit_status
           when deposit_status = 'awaiting' then 'not_required'::deposit_status
           else deposit_status end
  where id = p_id;

  -- Crédito: perdido (cancelamento tardio) ou devolvido
  select * into c from session_credits where appointment_id = p_id for update;
  if found then
    if p_forfeit then
      update session_credits set status = 'used', note = 'Perdido: cancelamento fora do prazo' where id = c.id;
      v_credit_result := 'forfeited';
    elsif c.expires_at > now() then
      update session_credits set status = 'available', appointment_id = null where id = c.id;
      v_credit_result := 'returned';
    else
      update session_credits set status = 'expired', appointment_id = null where id = c.id;
      v_credit_result := 'expired';
    end if;
  end if;

  -- Sinal pago e devolvido: gera uma conta a pagar (estorno) para a ADM
  if a.deposit_status = 'paid' and not p_forfeit then
    insert into transactions (type, category_id, source, description, amount_cents, status, due_on,
                              location_id, client_id, appointment_id, created_by)
    values ('expense', public._category('deposit_refund'), 'deposit_refund', 'Devolução de sinal',
            a.deposit_cents, 'pending', public._today(), a.location_id, a.client_id, a.id, p_actor)
    on conflict do nothing;
  end if;

  if p_forfeit then
    update profiles set late_cancel_count = late_cancel_count + 1 where id = a.client_id;
  end if;

  insert into appointment_status_history (appointment_id, from_status, to_status, actor_id, note)
  values (p_id, a.status, 'cancelled', p_actor, p_reason);

  perform public._enqueue(p_template, a.client_id, jsonb_build_object('motivo', coalesce(p_reason, '')), p_id, now(), p_template || ':' || p_id);

  -- Lista de espera: avisa quem espera por esse dia (assinantes primeiro)
  update waitlist_entries w set status = 'notified', notified_at = now()
  where w.status = 'waiting' and w.location_id = a.location_id
    and w.desired_date = (a.starts_at at time zone 'America/Sao_Paulo')::date
    and w.id in (select id from waitlist_entries
                 where status = 'waiting' and location_id = a.location_id
                   and desired_date = (a.starts_at at time zone 'America/Sao_Paulo')::date
                 order by is_subscriber desc, created_at limit 5);

  return jsonb_build_object('late', p_forfeit, 'credit', v_credit_result);
end $$;

create or replace function public.cancel_appointment(p_id uuid, p_reason text default null, p_forfeit boolean default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  a appointments;
  s studio_settings := public._settings();
  v_late boolean;
begin
  select * into a from appointments where id = p_id;
  if not found or (a.client_id <> auth.uid() and not public.is_admin()) then
    perform public._fail('NOT_FOUND', 'Agendamento não encontrado.');
  end if;
  v_late := a.status = 'confirmed' and a.starts_at - now() < make_interval(hours => s.cancel_window_hours);
  if public.is_admin() then
    -- A ADM decide se aplica a política (padrão: não aplica)
    return public._cancel_appointment(p_id, auth.uid(), p_reason, coalesce(p_forfeit, false), 'appointment_cancelled');
  end if;
  -- Cliente: pedido ainda pendente de aprovação nunca perde sinal/crédito
  return public._cancel_appointment(p_id, auth.uid(), p_reason, v_late, 'appointment_cancelled');
end $$;

create or replace function public.reject_appointment(p_id uuid, p_reason text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  perform public._require_admin();
  if (select status from appointments where id = p_id) <> 'pending' then
    perform public._fail('INVALID_STATUS', 'Só é possível recusar agendamentos pendentes.');
  end if;
  return public._cancel_appointment(p_id, auth.uid(), coalesce(p_reason, 'Horário recusado'), false, 'appointment_rejected');
end $$;

-- -----------------------------------------------------------------------------
-- APROVAÇÃO (1 toque). Se havia sinal pendente, a ADM confirma que o Pix chegou.
-- -----------------------------------------------------------------------------
create or replace function public.approve_appointment(p_id uuid, p_deposit_received boolean default true)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  a appointments;
begin
  perform public._require_admin();
  select * into a from appointments where id = p_id for update;
  if not found or a.status <> 'pending' then
    perform public._fail('INVALID_STATUS', 'Este agendamento não está pendente.');
  end if;
  if a.deposit_status = 'awaiting' and not p_deposit_received then
    perform public._fail('DEPOSIT_PENDING', 'O sinal ainda não foi recebido.');
  end if;

  update appointments set status = 'confirmed',
         deposit_status = case when deposit_status = 'awaiting' then 'paid'::deposit_status else deposit_status end
  where id = p_id;

  if a.deposit_status = 'awaiting' and a.deposit_cents > 0 then
    insert into transactions (type, category_id, source, description, amount_cents, fee_cents, payment_method,
                              status, paid_at, location_id, client_id, appointment_id, created_by)
    values ('income', public._category('deposit'), 'appointment_deposit', 'Sinal de agendamento',
            a.deposit_cents, public._fee_for('pix', 1, a.deposit_cents), 'pix',
            'paid', now(), a.location_id, a.client_id, a.id, auth.uid())
    on conflict do nothing;
  end if;

  insert into appointment_status_history (appointment_id, from_status, to_status, actor_id)
  values (p_id, 'pending', 'confirmed', auth.uid());
  perform public._enqueue('appointment_confirmed', a.client_id, '{}', p_id, now(), 'confirmed:' || p_id);
  return jsonb_build_object('id', p_id, 'status', 'confirmed');
end $$;

-- -----------------------------------------------------------------------------
-- REAGENDAMENTO (cliente dentro da política, ou ADM arrastando na agenda)
-- -----------------------------------------------------------------------------
create or replace function public.reschedule_appointment(p_id uuid, p_new_start timestamptz)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  a appointments;
  s studio_settings := public._settings();
  v_admin boolean := public.is_admin();
  c session_credits;
  v_plan plans;
  v_new_status public.appointment_status;
  v_prof uuid;
  v_len interval;
  v_blk interval;
begin
  select * into a from appointments where id = p_id for update;
  if not found or (a.client_id <> auth.uid() and not v_admin) then
    perform public._fail('NOT_FOUND', 'Agendamento não encontrado.');
  end if;
  if a.status not in ('pending', 'confirmed') then
    perform public._fail('INVALID_STATUS', 'Este agendamento não pode ser reagendado.');
  end if;
  v_len := a.ends_at - a.starts_at;
  v_blk := a.blocked_until - a.starts_at;
  v_new_status := a.status;
  v_prof := a.professional_id;

  select * into c from session_credits where appointment_id = p_id;
  if c.id is not null and c.expires_at <= p_new_start then
    perform public._fail('CREDIT_EXPIRES', 'A sessão do seu plano vence antes dessa data. Escolha uma data mais próxima.');
  end if;
  if c.id is not null then
    select pl.* into v_plan from subscriptions su join plans pl on pl.id = su.plan_id where su.id = c.subscription_id;
    if v_plan.min_days_between_sessions > 0 and exists (
      select 1 from session_credits c2 join appointments a2 on a2.id = c2.appointment_id
      where c2.subscription_id = c.subscription_id and c2.type = c.type and a2.id <> p_id
        and a2.status in ('pending', 'confirmed', 'done')
        and abs(extract(epoch from (a2.starts_at - p_new_start))) < v_plan.min_days_between_sessions * 86400
    ) then
      perform public._fail('MIN_INTERVAL', format('As sessões do plano precisam de %s dias de intervalo.', v_plan.min_days_between_sessions));
    end if;
  end if;

  if not v_admin then
    if a.status = 'confirmed' and a.starts_at - now() < make_interval(hours => s.cancel_window_hours) then
      perform public._fail('OUTSIDE_POLICY',
        format('Reagendamentos precisam ser feitos com pelo menos %s horas de antecedência. Fale com a gente pelo WhatsApp.', s.cancel_window_hours));
    end if;
    select sl.professional_id into v_prof
    from public._available_slots(a.client_id, a.location_id, a.service_id,
                                 (p_new_start at time zone s.timezone)::date, p_id, true) sl
    where sl.starts_at = p_new_start limit 1;
    if v_prof is null then
      perform public._fail('SLOT_UNAVAILABLE', 'Esse horário não está disponível.');
    end if;
    -- Volta para aprovação, exceto assinante com confirmação automática
    v_new_status := case when c.id is not null and s.auto_confirm_subscribers
                         then 'confirmed'::appointment_status else 'pending'::appointment_status end;
  end if;

  begin
    update appointments set starts_at = p_new_start, ends_at = p_new_start + v_len,
           blocked_until = p_new_start + v_blk, status = v_new_status, professional_id = v_prof,
           presence_confirmed_at = null
    where id = p_id;
  exception when exclusion_violation then
    perform public._fail('SLOT_TAKEN', 'Esse horário já está ocupado.');
  end;

  insert into appointment_status_history (appointment_id, from_status, to_status, actor_id, note)
  values (p_id, a.status, v_new_status, auth.uid(),
          'Reagendado de ' || public._fmt_date(a.starts_at) || ' ' || public._fmt_time(a.starts_at));
  perform public._enqueue('appointment_rescheduled', a.client_id, '{}', p_id, now(),
                          'resched:' || p_id || ':' || extract(epoch from p_new_start)::bigint);
  return jsonb_build_object('id', p_id, 'status', v_new_status);
end $$;

-- -----------------------------------------------------------------------------
-- ATENDIMENTO REALIZADO → entrada no financeiro (sem duplicidade) + mensagens
-- -----------------------------------------------------------------------------
create or replace function public.complete_appointment(
  p_id uuid, p_payment_method public.payment_method default 'pix',
  p_paid_cents integer default null, p_installments integer default 1
) returns jsonb language plpgsql security definer set search_path = public as $$
declare
  a appointments;
  s studio_settings := public._settings();
  v_due integer;
  v_paid integer;
  v_credit uuid;
  v_visits integer;
begin
  perform public._require_admin();
  select * into a from appointments where id = p_id for update;
  if not found or a.status not in ('pending', 'confirmed') then
    perform public._fail('INVALID_STATUS', 'Este agendamento não pode ser finalizado.');
  end if;

  v_due := greatest(a.price_cents - a.discount_cents
                    - case when a.deposit_status = 'paid' then a.deposit_cents else 0 end, 0);
  v_paid := greatest(coalesce(p_paid_cents, v_due), 0);

  update appointments set status = 'done', paid_cents = v_paid,
         payment_method = case when v_paid > 0 then p_payment_method end,
         deposit_status = case when deposit_status = 'awaiting' then 'not_required'::deposit_status else deposit_status end
  where id = p_id;

  update session_credits set status = 'used' where appointment_id = p_id returning id into v_credit;

  if v_paid > 0 then
    insert into transactions (type, category_id, source, description, amount_cents, fee_cents, payment_method,
                              installments, status, paid_at, location_id, client_id, appointment_id, created_by)
    values ('income', public._category('service_revenue'), 'appointment_payment',
            (select name from services where id = a.service_id),
            v_paid, public._fee_for(p_payment_method, p_installments, v_paid), p_payment_method,
            greatest(coalesce(p_installments, 1), 1), 'paid', now(), a.location_id, a.client_id, a.id, auth.uid())
    on conflict do nothing;
  end if;

  insert into appointment_status_history (appointment_id, from_status, to_status, actor_id)
  values (p_id, a.status, 'done', auth.uid());

  -- Mensagens pós-atendimento
  perform public._enqueue('aftercare', a.client_id, '{}', p_id, now(), 'aftercare:' || p_id);
  perform public._enqueue('review_request', a.client_id, '{}', p_id, now() + interval '3 hours', 'review:' || p_id);
  if (select kind from services where id = a.service_id) in ('application', 'maintenance') then
    perform public._enqueue('maintenance_reminder', a.client_id, '{}', p_id,
                            a.starts_at + make_interval(days => s.maintenance_reminder_days), 'maint:' || p_id);
  end if;
  -- Oferta do clube para avulsas recorrentes
  if v_credit is null and not public._has_active_subscription(a.client_id) then
    select count(*) into v_visits from appointments where client_id = a.client_id and status = 'done';
    if v_visits >= s.subscription_offer_after_visits then
      perform public._enqueue('subscription_offer', a.client_id, '{}', p_id, now() + interval '1 day',
                              'suboffer:' || a.client_id || ':' || v_visits);
    end if;
  end if;

  -- Fidelidade (se ativada)
  if (select enabled from loyalty_settings where id = 1) then
    insert into loyalty_ledger (client_id, points, reason, appointment_id)
    select a.client_id,
           case when ls.mode = 'stamps' then 1 else floor(greatest(a.price_cents - a.discount_cents, 0) / 100.0 * ls.points_per_real)::int end
             * case when v_credit is not null or public._has_active_subscription(a.client_id) then ls.subscriber_multiplier else 1 end,
           'appointment', a.id
    from loyalty_settings ls where ls.id = 1
    on conflict do nothing;
  end if;

  return jsonb_build_object('id', p_id, 'status', 'done', 'paid_cents', v_paid);
end $$;

create or replace function public.mark_no_show(p_id uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  a appointments;
begin
  perform public._require_admin();
  select * into a from appointments where id = p_id for update;
  if not found or a.status not in ('pending', 'confirmed') then
    perform public._fail('INVALID_STATUS', 'Status inválido.');
  end if;
  update appointments set status = 'no_show',
         deposit_status = case when deposit_status = 'paid' then 'forfeited'::deposit_status
                               when deposit_status = 'awaiting' then 'not_required'::deposit_status
                               else deposit_status end
  where id = p_id;
  update session_credits set status = 'used', note = 'Perdido: não compareceu' where appointment_id = p_id;
  update profiles set no_show_count = no_show_count + 1 where id = a.client_id;
  insert into appointment_status_history (appointment_id, from_status, to_status, actor_id)
  values (p_id, a.status, 'no_show', auth.uid());
  return jsonb_build_object('id', p_id, 'status', 'no_show');
end $$;

create or replace function public.confirm_presence(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  update appointments set presence_confirmed_at = now()
  where id = p_id and client_id = auth.uid() and status in ('pending', 'confirmed');
  if not found then perform public._fail('NOT_FOUND', 'Agendamento não encontrado.'); end if;
end $$;

-- -----------------------------------------------------------------------------
-- ASSINATURA: pagamento confirmado → ciclo novo + créditos + receita recorrente
-- Chamada pelo webhook do gateway (service role) ou pela ADM (pagamento manual).
-- Idempotente: cobrança já paga não gera nada de novo.
-- -----------------------------------------------------------------------------
create or replace function public._months_in_cycle(p_cycle public.billing_cycle) returns integer
language sql immutable as $$
  select case p_cycle when 'monthly' then 1 when 'quarterly' then 3 else 6 end
$$;

create or replace function public.subscription_payment_confirmed(
  p_charge_id uuid, p_paid_at timestamptz default now(), p_net_cents integer default null,
  p_method public.payment_method default null
) returns jsonb language plpgsql security definer set search_path = public as $$
declare
  ch charges;
  su subscriptions;
  pl plans;
  v_prev subscription_cycles;
  v_cycle_id uuid;
  v_start date;
  v_end date;
  v_months integer;
  v_rolled integer := 0;
  v_actor_kind text := case when auth.uid() is null then 'gateway' else 'admin' end;
begin
  if auth.uid() is not null then perform public._require_admin(); end if;

  select * into ch from charges where id = p_charge_id for update;
  if not found then perform public._fail('NOT_FOUND', 'Cobrança não encontrada.'); end if;
  if ch.status = 'paid' then
    return jsonb_build_object('charge_id', ch.id, 'already_processed', true);
  end if;

  update charges set status = 'paid', paid_at = p_paid_at,
         net_amount_cents = coalesce(p_net_cents, net_amount_cents, amount_cents),
         payment_method = coalesce(p_method, payment_method)
  where id = ch.id;

  -- Receita (recorrente para mensalidade)
  insert into transactions (type, category_id, source, description, amount_cents, fee_cents, payment_method,
                            status, paid_at, occurred_on, client_id, charge_id)
  values ('income',
          public._category(case ch.kind when 'subscription' then 'recurring_revenue' else 'service_revenue' end),
          'subscription_charge',
          case ch.kind when 'subscription' then 'Mensalidade do clube' when 'setup_fee' then 'Adesão ao clube'
                       when 'early_cancel_fee' then 'Multa de fidelidade' else 'Cobrança' end,
          ch.amount_cents, greatest(ch.amount_cents - coalesce(p_net_cents, ch.amount_cents), 0),
          coalesce(p_method, ch.payment_method), 'paid', p_paid_at,
          (p_paid_at at time zone 'America/Sao_Paulo')::date, ch.client_id, ch.id)
  on conflict do nothing;

  if ch.kind <> 'subscription' or ch.subscription_id is null then
    return jsonb_build_object('charge_id', ch.id, 'renewed', false);
  end if;

  select * into su from subscriptions where id = ch.subscription_id for update;
  -- Troca de plano agendada entra em vigor no novo ciclo
  if su.pending_plan_id is not null then
    insert into subscription_events (subscription_id, type, data, actor_kind)
    values (su.id, 'plan_changed', jsonb_build_object('from', su.plan_id, 'to', su.pending_plan_id), 'system');
    update subscriptions set plan_id = pending_plan_id, pending_plan_id = null where id = su.id
    returning * into su;
  end if;
  select * into pl from plans where id = su.plan_id;
  v_months := public._months_in_cycle(su.billing_cycle);

  -- Fecha o ciclo anterior: sobras expiram ou acumulam por 1 ciclo
  select * into v_prev from subscription_cycles where subscription_id = su.id and closed_at is null
  order by period_start desc limit 1;
  v_start := greatest(ch.due_date, coalesce(v_prev.period_end, ch.due_date));
  v_end := (v_start + make_interval(months => v_months))::date;

  insert into subscription_cycles (subscription_id, period_start, period_end, charge_id)
  values (su.id, v_start, v_end, ch.id)
  returning id into v_cycle_id;

  if v_prev.id is not null then
    if pl.rollover_cycles >= 1 then
      with moved as (
        update session_credits set source = 'rollover', cycle_id = v_cycle_id,
               expires_at = (v_end::timestamp at time zone 'America/Sao_Paulo'),
               note = 'Acumulado do ciclo anterior'
        where cycle_id = v_prev.id and status = 'available' and source = 'plan'
        returning 1)
      select count(*) into v_rolled from moved;
    end if;
    update session_credits set status = 'expired'
    where cycle_id = v_prev.id and status = 'available';
    update subscription_cycles set closed_at = now() where id = v_prev.id;
  end if;

  -- Créditos do novo ciclo (por mês × meses do ciclo)
  insert into session_credits (subscription_id, cycle_id, type, source, expires_at)
  select su.id, v_cycle_id, t.type, 'plan', (v_end::timestamp at time zone 'America/Sao_Paulo')
  from (
    select 'maintenance'::credit_type as type, generate_series(1, pl.sessions_per_cycle * v_months)
    union all
    select 'extra'::credit_type, generate_series(1, pl.extras_per_cycle * v_months)
  ) t;

  update subscriptions set
    status = case when status in ('awaiting_payment', 'past_due', 'suspended') then 'active'::subscription_status else status end,
    started_at = coalesce(started_at, p_paid_at),
    commitment_ends_at = coalesce(commitment_ends_at, (v_start + make_interval(months => pl.min_commitment_months))::date),
    next_billing_date = v_end,
    past_due_since = null,
    payment_method = coalesce(p_method, payment_method)
  where id = su.id;

  insert into subscription_events (subscription_id, type, data, actor_kind, actor_id)
  values (su.id, 'payment_confirmed',
          jsonb_build_object('charge_id', ch.id, 'period_start', v_start, 'period_end', v_end, 'rolled_over', v_rolled),
          v_actor_kind, auth.uid());

  perform public._enqueue(case when su.status = 'awaiting_payment' then 'club_welcome' else 'club_payment_confirmed' end,
                          su.client_id,
                          jsonb_build_object('plano', pl.name,
                                             'saldo_sessoes', (select count(*) from session_credits
                                                               where subscription_id = su.id and status = 'available')::text,
                                             'proxima_cobranca', to_char(v_end, 'DD/MM/YYYY')),
                          null, now(), 'subpaid:' || ch.id);

  return jsonb_build_object('charge_id', ch.id, 'renewed', true, 'cycle_id', v_cycle_id,
                            'period_start', v_start, 'period_end', v_end, 'rolled_over', v_rolled);
end $$;

-- -----------------------------------------------------------------------------
-- ROTINA DIÁRIA (pg_cron). Idempotente: pode rodar mais de uma vez no dia.
-- -----------------------------------------------------------------------------
create or replace function public.run_daily_jobs() returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  s studio_settings := public._settings();
  v_today date := public._today();
  r record;
  n_reminders integer := 0;
  n_birthdays integer := 0;
  n_suspended integer := 0;
  n_cancelled integer := 0;
  n_expired integer := 0;
  n_recurring integer := 0;
begin
  -- 1) Lembrete 24h antes (agendamentos de amanhã)
  for r in select a.id, a.client_id from appointments a
           where a.status in ('pending', 'confirmed')
             and (a.starts_at at time zone s.timezone)::date = v_today + 1 loop
    perform public._enqueue('reminder_24h', r.client_id, '{}', r.id, now(), 'rem24:' || r.id);
    n_reminders := n_reminders + 1;
  end loop;

  -- 2) Lembrete de manutenção perde o sentido se a cliente já agendou
  update notifications_outbox o set status = 'skipped'
  where o.template_key = 'maintenance_reminder' and o.status in ('pending', 'awaiting_click')
    and exists (select 1 from appointments a where a.client_id = o.client_id
                and a.status in ('pending', 'confirmed') and a.starts_at > now());

  -- 3) Aniversariantes do dia
  for r in select id from profiles
           where deleted_at is null and role = 'client' and birth_date is not null
             and to_char(birth_date, 'MM-DD') = to_char(v_today, 'MM-DD') loop
    perform public._enqueue('birthday', r.id, '{}', null, now(), 'bday:' || r.id || ':' || extract(year from v_today));
    n_birthdays := n_birthdays + 1;
  end loop;

  -- 4) Revisão anual da anamnese
  for r in select distinct on (client_id) client_id, review_due_at from anamneses
           order by client_id, filled_at desc loop
    if r.review_due_at <= v_today then
      perform public._enqueue('anamnesis_review', r.client_id, '{}', null, now(), 'anam:' || r.client_id || ':' || r.review_due_at);
    end if;
  end loop;

  -- 5) Reativação: último atendimento exatamente há N dias e nada agendado
  for r in select a.client_id from appointments a
           group by a.client_id
           having max(a.starts_at) filter (where a.status = 'done') is not null
              and (max(a.starts_at) filter (where a.status = 'done') at time zone s.timezone)::date = v_today - s.reactivation_after_days
              and not bool_or(a.status in ('pending', 'confirmed') and a.starts_at > now()) loop
    perform public._enqueue('reactivation', r.client_id, '{}', null, now(), 'react:' || r.client_id || ':' || v_today);
  end loop;

  -- 6) Despesas fixas do mês (contas a pagar)
  insert into transactions (type, category_id, source, description, amount_cents, status, occurred_on, due_on,
                            location_id, recurring_expense_id, competence)
  select 'expense', e.category_id, 'recurring_expense', e.description, e.amount_cents, 'pending',
         make_date(extract(year from v_today)::int, extract(month from v_today)::int, e.due_day),
         make_date(extract(year from v_today)::int, extract(month from v_today)::int, e.due_day),
         e.location_id, e.id, date_trunc('month', v_today)::date
  from recurring_expenses e where e.active
  on conflict do nothing;
  get diagnostics n_recurring = row_count;

  -- 7) Clube: cobranças vencidas → assinatura em atraso
  update charges set status = 'overdue' where status = 'pending' and due_date < v_today;
  update subscriptions su set status = 'past_due', past_due_since = coalesce(su.past_due_since, ch.due_date)
  from charges ch
  where ch.subscription_id = su.id and ch.kind = 'subscription' and ch.status in ('overdue', 'failed')
    and su.status = 'active';

  -- 8) Atraso > X dias → suspensa (créditos bloqueados; agendamentos futuros voltam a pendente)
  for r in select id, client_id from subscriptions
           where status = 'past_due' and past_due_since <= v_today - s.suspend_after_days loop
    update subscriptions set status = 'suspended' where id = r.id;
    update appointments a set status = 'pending'
    from session_credits c
    where c.appointment_id = a.id and c.subscription_id = r.id and a.status = 'confirmed' and a.starts_at > now();
    insert into subscription_events (subscription_id, type, actor_kind) values (r.id, 'suspended', 'system');
    perform public._enqueue('club_payment_failed', r.client_id, '{}', null, now(), 'susp:' || r.id || ':' || v_today);
    n_suspended := n_suspended + 1;
  end loop;

  -- 9) Atraso > Y dias → cancelada (créditos e reservas futuras liberados)
  for r in select id, client_id from subscriptions
           where status in ('past_due', 'suspended') and past_due_since <= v_today - s.cancel_after_days loop
    update subscriptions set status = 'cancelled', cancelled_at = now(), cancel_reason = 'Inadimplência' where id = r.id;
    update session_credits set status = 'expired', appointment_id = null
    where subscription_id = r.id and status = 'available';
    insert into subscription_events (subscription_id, type, actor_kind) values (r.id, 'cancelled_delinquency', 'system');
    perform public._enqueue('club_cancelled', r.client_id, '{}', null, now(), 'subcancel:' || r.id);
    n_cancelled := n_cancelled + 1;
  end loop;

  -- 10) Créditos vencidos
  update session_credits set status = 'expired' where status = 'available' and expires_at <= now();
  get diagnostics n_expired = row_count;

  return jsonb_build_object('reminders', n_reminders, 'birthdays', n_birthdays, 'recurring_expenses', n_recurring,
                            'suspended', n_suspended, 'cancelled', n_cancelled, 'credits_expired', n_expired);
end $$;

-- -----------------------------------------------------------------------------
-- PAINEL: indicadores do dashboard (uma chamada)
-- -----------------------------------------------------------------------------
create or replace function public.admin_dashboard() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  v_today date := public._today();
  v_month date := date_trunc('month', v_today)::date;
  v_week_end date := v_today + 7;
  res jsonb;
begin
  perform public._require_admin();
  select jsonb_build_object(
    'pending_count', (select count(*) from appointments where status = 'pending' and starts_at > now()),
    'today_count', (select count(*) from appointments where status in ('pending', 'confirmed', 'done')
                    and (starts_at at time zone 'America/Sao_Paulo')::date = v_today),
    'week_count', (select count(*) from appointments where status in ('pending', 'confirmed')
                   and (starts_at at time zone 'America/Sao_Paulo')::date between v_today and v_week_end),
    'month_income_cents', (select coalesce(sum(amount_cents), 0) from transactions
                           where type = 'income' and status = 'paid' and occurred_on >= v_month),
    'month_recurring_cents', (select coalesce(sum(t.amount_cents), 0) from transactions t
                              join finance_categories c on c.id = t.category_id
                              where t.type = 'income' and t.status = 'paid' and t.occurred_on >= v_month
                                and c.system_key = 'recurring_revenue'),
    'month_expense_cents', (select coalesce(sum(amount_cents), 0) from transactions
                            where type = 'expense' and status = 'paid' and occurred_on >= v_month),
    'cash_balance_cents', (select coalesce(sum(case when type = 'income' then net_cents else -net_cents end), 0)
                           from transactions where status = 'paid'),
    'payables_due_cents', (select coalesce(sum(amount_cents), 0) from transactions
                           where type = 'expense' and status = 'pending' and due_on <= v_week_end),
    'month_goal_cents', (select target_cents from revenue_goals where month = v_month),
    'active_subscribers', (select count(*) from subscriptions where status = 'active'),
    'mrr_cents', (select coalesce(sum(round(p.price_cents
                    * (1 - coalesce(case s.billing_cycle when 'quarterly' then p.quarterly_discount_pct
                                                         when 'semiannual' then p.semiannual_discount_pct end, 0) / 100.0))), 0)::int
                  from subscriptions s join plans p on p.id = s.plan_id where s.status = 'active'),
    'delinquent_subscribers', (select count(*) from subscriptions where status in ('past_due', 'suspended')),
    'charges_next_7_days', (select count(*) from charges where status = 'pending' and due_date between v_today and v_week_end),
    'cancellations_month', (select count(*) from subscriptions where status = 'cancelled' and cancelled_at >= v_month),
    'messages_waiting', (select count(*) from notifications_outbox where status = 'awaiting_click' and scheduled_for <= now()),
    'birthdays_week', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'name', full_name, 'whatsapp', whatsapp,
                                                                    'birth_date', birth_date) order by to_char(birth_date, 'MM-DD'))
                       from profiles
                       where role = 'client' and deleted_at is null and birth_date is not null
                         and make_date(extract(year from v_today)::int, extract(month from birth_date)::int,
                                       least(extract(day from birth_date)::int, 28)) between v_today and v_week_end), '[]'),
    'maintenance_due', coalesce((select jsonb_agg(x order by x ->> 'last_visit') from (
                         select jsonb_build_object('id', p.id, 'name', p.full_name, 'whatsapp', p.whatsapp,
                                                   'last_visit', max(a.starts_at)) as x
                         from appointments a join profiles p on p.id = a.client_id
                         join services sv on sv.id = a.service_id
                         where a.status = 'done' and sv.kind in ('application', 'maintenance')
                         group by p.id
                         having max(a.starts_at) < now() - interval '14 days'
                            and max(a.starts_at) > now() - interval '35 days'
                            and not exists (select 1 from appointments f where f.client_id = p.id
                                            and f.status in ('pending', 'confirmed') and f.starts_at > now())
                         limit 20) q), '[]')
  ) into res;
  return res;
end $$;

-- -----------------------------------------------------------------------------
-- LGPD: exportar e excluir meus dados
-- -----------------------------------------------------------------------------
create or replace function public.export_my_data() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'exported_at', now(),
    'profile', (select to_jsonb(p) - 'admin_notes' - 'tags' from profiles p where p.id = auth.uid()),
    'consents', coalesce((select jsonb_agg(to_jsonb(c)) from consents c where c.client_id = auth.uid()), '[]'),
    'anamneses', coalesce((select jsonb_agg(to_jsonb(a)) from anamneses a where a.client_id = auth.uid()), '[]'),
    'appointments', coalesce((select jsonb_agg(to_jsonb(a) - 'admin_notes') from appointments a where a.client_id = auth.uid()), '[]'),
    'subscriptions', coalesce((select jsonb_agg(to_jsonb(s)) from subscriptions s where s.client_id = auth.uid()), '[]'),
    'charges', coalesce((select jsonb_agg(to_jsonb(c)) from charges c where c.client_id = auth.uid()), '[]')
  )
$$;

-- Anonimiza a conta (registros financeiros ficam, sem dados pessoais, pelo prazo fiscal).
-- Chamada pelo servidor (service role), que também remove as fotos e desativa o login.
create or replace function public.anonymize_client(p_client_id uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  update appointments set status = 'cancelled', cancelled_at = now(), cancel_reason = 'Conta excluída (LGPD)'
  where client_id = p_client_id and status in ('pending', 'confirmed');
  update session_credits set status = 'expired', appointment_id = null
  where subscription_id in (select id from subscriptions where client_id = p_client_id) and status in ('available', 'reserved');
  update subscriptions set status = 'cancelled', cancelled_at = now(), cancel_reason = 'Conta excluída (LGPD)'
  where client_id = p_client_id and status <> 'cancelled';
  delete from anamneses where client_id = p_client_id;
  delete from appointment_photos where client_id = p_client_id;
  delete from notifications_outbox where client_id = p_client_id;
  delete from waitlist_entries where client_id = p_client_id;
  update consents set revoked_at = now(), ip = null, user_agent = null where client_id = p_client_id;
  update profiles set full_name = 'Cliente removida', email = p_client_id || '@removido.invalid',
         whatsapp = null, birth_date = null, cpf = null, marketing_opt_in = false, tags = '{}',
         admin_notes = null, deleted_at = now()
  where id = p_client_id;
end $$;

-- -----------------------------------------------------------------------------
-- AUDITORIA: registra alterações feitas pela ADM ou pelo sistema
-- -----------------------------------------------------------------------------
create or replace function public._audit() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_actor uuid := auth.uid();
begin
  if v_actor is not null and not public.is_staff() then
    return coalesce(new, old);  -- ações da própria cliente já ficam no histórico do agendamento
  end if;
  insert into audit_log (actor_id, action, entity, entity_id, before, after)
  values (v_actor, tg_op, tg_table_name,
          coalesce((case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end) ->> 'id', ''),
          case when tg_op <> 'INSERT' then to_jsonb(old) end,
          case when tg_op <> 'DELETE' then to_jsonb(new) end);
  return coalesce(new, old);
end $$;

do $$
declare t text;
begin
  foreach t in array array['appointments', 'transactions', 'services', 'plans', 'subscriptions', 'studio_settings',
                           'schedule_blocks', 'working_hours', 'locations', 'session_credits', 'charges',
                           'message_templates', 'recurring_expenses', 'payment_method_fees', 'staff_invites'] loop
    execute format('create trigger trg_audit_%1$s after insert or update or delete on public.%1$I
                    for each row execute function public._audit()', t);
  end loop;
end $$;

-- -----------------------------------------------------------------------------
-- Permissões das funções: internas e de servidor não ficam expostas
-- -----------------------------------------------------------------------------
do $$
declare f record;
begin
  for f in select p.oid::regprocedure as sig, p.proname from pg_proc p
           join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.prokind = 'f' loop
    execute format('revoke all on function %s from public', f.sig);
    if f.proname in ('_today', '_brl', '_fmt_date', '_fmt_time') then
      execute format('grant execute on function %s to anon, authenticated, service_role', f.sig);
    elsif f.proname like '\_%' or f.proname in ('handle_new_user', 'touch_updated_at', 'complete_profile',
        'submit_anamnesis', 'subscription_payment_confirmed', 'run_daily_jobs', 'anonymize_client') then
      execute format('revoke all on function %s from anon, authenticated', f.sig);
      execute format('grant execute on function %s to service_role', f.sig);
    elsif f.proname in ('get_available_slots', 'get_available_days', 'booking_quote', 'is_admin', 'is_staff') then
      execute format('grant execute on function %s to anon, authenticated, service_role', f.sig);
    else
      execute format('revoke all on function %s from anon', f.sig);
      execute format('grant execute on function %s to authenticated, service_role', f.sig);
    end if;
  end loop;
end $$;
-- A ADM também registra pagamento manual de mensalidade (a função checa is_admin)
grant execute on function public.subscription_payment_confirmed(uuid, timestamptz, integer, public.payment_method) to authenticated;
