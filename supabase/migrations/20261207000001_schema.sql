-- =============================================================================
-- Rafaelli Ribeiro Lash Designer — esquema do banco (todas as fases)
-- -----------------------------------------------------------------------------
-- Convenções:
--   * valores monetários em centavos (integer), sufixo _cents
--   * datas/horas em timestamptz (UTC); exibição em America/Sao_Paulo
--   * horários de expediente em "time" local do studio (America/Sao_Paulo)
--   * escritas sensíveis (agendar, cancelar, créditos, financeiro automático)
--     acontecem SOMENTE por funções (ver 0002_functions.sql); as tabelas ficam
--     protegidas por RLS (0003_rls.sql)
-- =============================================================================

create extension if not exists btree_gist;
create extension if not exists pgcrypto;

-- -----------------------------------------------------------------------------
-- Tipos
-- -----------------------------------------------------------------------------
create type public.user_role          as enum ('client', 'admin', 'professional');
create type public.appointment_status as enum ('pending', 'confirmed', 'done', 'cancelled', 'no_show');
create type public.appointment_source as enum ('online', 'manual');
create type public.deposit_status     as enum ('not_required', 'awaiting', 'paid', 'forfeited', 'refunded');
create type public.service_kind       as enum ('application', 'maintenance', 'removal', 'other');
create type public.consent_type       as enum ('lgpd', 'marketing', 'anamnesis_term', 'club_terms', 'photo_publication');
create type public.subscription_status as enum ('awaiting_payment', 'active', 'past_due', 'suspended', 'paused', 'cancelled');
create type public.billing_cycle      as enum ('monthly', 'quarterly', 'semiannual');
create type public.credit_type        as enum ('maintenance', 'extra', 'removal');
create type public.credit_source      as enum ('plan', 'rollover', 'courtesy', 'referral');
create type public.credit_status      as enum ('available', 'reserved', 'used', 'expired');
create type public.charge_kind        as enum ('subscription', 'deposit', 'setup_fee', 'early_cancel_fee', 'service');
create type public.charge_status      as enum ('pending', 'paid', 'overdue', 'failed', 'refunded', 'cancelled');
create type public.payment_method     as enum ('pix', 'cash', 'debit', 'credit', 'credit_installments', 'boleto',
                                               'gateway_pix', 'gateway_card', 'gateway_boleto', 'other');
create type public.tx_type            as enum ('income', 'expense');
create type public.tx_status          as enum ('paid', 'pending');
create type public.tx_source          as enum ('manual', 'appointment_deposit', 'appointment_payment', 'subscription_charge',
                                               'inventory_purchase', 'recurring_expense', 'gateway_fee', 'deposit_refund');
create type public.notification_channel as enum ('whatsapp', 'email');
create type public.notification_status  as enum ('pending', 'awaiting_click', 'sent', 'failed', 'skipped');

-- Função utilitária: atualiza updated_at
create or replace function public.touch_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

-- =============================================================================
-- 1. CONFIGURAÇÃO E PESSOAS
-- =============================================================================

-- Configurações do studio (linha única, id = 1)
create table public.studio_settings (
  id                           smallint primary key default 1 check (id = 1),
  studio_name                  text not null default 'Rafaelli Ribeiro Lash Designer',
  tagline                      text default 'Extensão de cílios com delicadeza e técnica',
  instagram                    text default 'lashrafaelliribeiro',
  whatsapp                     text default '+5541991467139',        -- E.164
  contact_email                text,
  logo_path                    text,                                  -- bucket public-assets
  palette                      jsonb not null default '{"primary":"#B76E79","accent":"#C9A15B","background":"#FBF7F4","surface":"#F3E7E1","text":"#2B2024"}',
  pix_key                      text,
  pix_holder_name              text,
  timezone                     text not null default 'America/Sao_Paulo',
  site_url                     text not null default 'http://localhost:3000',
  max_pending_per_client       integer not null default 3,
  -- Agenda
  slot_step_min                integer not null default 15 check (slot_step_min between 5 and 60),
  default_buffer_min           integer not null default 15 check (default_buffer_min >= 0),
  min_advance_hours            integer not null default 2 check (min_advance_hours >= 0),
  max_advance_days_regular     integer not null default 15 check (max_advance_days_regular > 0),
  max_advance_days_subscriber  integer not null default 30 check (max_advance_days_subscriber > 0),
  late_tolerance_min           integer not null default 15,
  cancel_window_hours          integer not null default 24,
  maintenance_max_days         integer not null default 21,           -- além disso: sugerir nova aplicação
  auto_confirm_subscribers     boolean not null default true,
  -- Sinal (clientes avulsas)
  deposit_enabled              boolean not null default true,
  deposit_percent              integer not null default 30 check (deposit_percent between 0 and 100),
  -- Clube / inadimplência (Fase 2)
  dunning_retry_days           integer[] not null default '{1,3,5}',
  suspend_after_days           integer not null default 7,
  cancel_after_days            integer not null default 30,
  plan_change_mode             text not null default 'next_cycle' check (plan_change_mode in ('next_cycle', 'immediate_prorated')),
  pause_max_days_per_year      integer not null default 60,
  -- Lembretes
  maintenance_reminder_days    integer not null default 15,
  reactivation_after_days      integer not null default 60,
  subscription_offer_after_visits integer not null default 3,
  -- Textos (editáveis no ADM). *_version muda quando o texto muda: os aceites guardam a versão
  aftercare_text               text not null default '',
  cancellation_policy_text     text not null default '',
  privacy_policy_text          text not null default '',
  privacy_policy_version       integer not null default 1,
  anamnesis_term_text          text not null default '',
  anamnesis_term_version       integer not null default 1,
  club_terms_text              text not null default '',
  club_terms_version           integer not null default 1,
  updated_at                   timestamptz not null default now()
);
create trigger trg_settings_touch before update on public.studio_settings
  for each row execute function public.touch_updated_at();

-- Locais de atendimento
create table public.locations (
  id           uuid primary key default gen_random_uuid(),
  name         text not null,
  neighborhood text not null,
  city         text not null,
  state        text not null default 'PR',
  address      text,
  maps_url     text,
  active       boolean not null default true,
  sort_order   integer not null default 0,
  created_at   timestamptz not null default now()
);

-- E-mails convidados como equipe: ao se cadastrar, recebem o papel indicado
create table public.staff_invites (
  email      text primary key check (email = lower(email)),
  role       public.user_role not null check (role <> 'client'),
  created_at timestamptz not null default now()
);

-- Perfil (1:1 com auth.users)
create table public.profiles (
  id                  uuid primary key references auth.users (id) on delete cascade,
  role                public.user_role not null default 'client',
  full_name           text,
  email               text not null,
  whatsapp            text,                                  -- E.164, ex.: +5541991467139
  birth_date          date,
  cpf                 text,                                  -- só p/ assinatura/pagamento online
  marketing_opt_in    boolean not null default false,
  referral_code       text unique default upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8)),
  referred_by         uuid references public.profiles (id),
  tags                text[] not null default '{}',
  admin_notes         text,
  no_show_count       integer not null default 0,
  late_cancel_count   integer not null default 0,
  gateway_customer_id text,
  profile_completed_at timestamptz,                          -- nome/WhatsApp/aniversário/LGPD preenchidos
  deleted_at          timestamptz,                           -- LGPD: conta anonimizada
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);
create index on public.profiles (role);
create index on public.profiles (lower(full_name));
create trigger trg_profiles_touch before update on public.profiles
  for each row execute function public.touch_updated_at();

-- Profissionais (hoje: só a proprietária). Agenda, expediente e bloqueios são por profissional.
create table public.professionals (
  id           uuid primary key default gen_random_uuid(),
  profile_id   uuid unique references public.profiles (id) on delete set null,
  display_name text not null,
  color        text not null default '#B76E79',
  active       boolean not null default true,
  created_at   timestamptz not null default now()
);

-- Aceites (prova do consentimento: versão do texto, data/hora, IP, navegador)
create table public.consents (
  id          uuid primary key default gen_random_uuid(),
  client_id   uuid not null references public.profiles (id) on delete cascade,
  type        public.consent_type not null,
  version     integer not null default 1,
  accepted_at timestamptz not null default now(),
  ip          inet,
  user_agent  text,
  revoked_at  timestamptz,
  details     jsonb not null default '{}'
);
create index on public.consents (client_id, type);

-- Ficha de anamnese (cada revisão = nova linha; a mais recente vale)
create table public.anamneses (
  id                        uuid primary key default gen_random_uuid(),
  client_id                 uuid not null references public.profiles (id) on delete cascade,
  allergy_cyanoacrylate     boolean not null default false,
  allergy_latex             boolean not null default false,
  allergy_tape              boolean not null default false,
  allergy_other             text,
  eye_sensitivity           boolean not null default false,
  contact_lenses            boolean not null default false,
  recent_eye_surgery        boolean not null default false,
  eye_infection             boolean not null default false,   -- conjuntivite/blefarite
  pregnant_or_breastfeeding boolean not null default false,
  eye_drops_or_medication   text,
  rubs_eyes                 boolean not null default false,
  sleep_position            text check (sleep_position in ('costas', 'lado', 'brucos', 'varia')),
  notes                     text,
  consent_id                uuid references public.consents (id),
  filled_at                 timestamptz not null default now(),
  review_due_at             date not null default (current_date + interval '1 year')::date
);
create index on public.anamneses (client_id, filled_at desc);

-- =============================================================================
-- 2. CATÁLOGO
-- =============================================================================
create table public.service_categories (
  id         uuid primary key default gen_random_uuid(),
  name       text not null unique,
  sort_order integer not null default 0
);

create table public.services (
  id                   uuid primary key default gen_random_uuid(),
  category_id          uuid references public.service_categories (id),
  kind                 public.service_kind not null default 'other',
  name                 text not null,
  description          text,
  photo_path           text,
  price_cents          integer not null check (price_cents >= 0),
  duration_min         integer not null check (duration_min > 0),
  buffer_after_min     integer check (buffer_after_min >= 0),  -- null = padrão das configurações
  material_cost_cents  integer not null default 0,
  plan_eligible        boolean not null default false,          -- pode entrar em planos do clube
  active               boolean not null default true,
  sort_order           integer not null default 0,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now()
);
create trigger trg_services_touch before update on public.services
  for each row execute function public.touch_updated_at();

create table public.service_locations (
  service_id  uuid not null references public.services (id) on delete cascade,
  location_id uuid not null references public.locations (id) on delete cascade,
  primary key (service_id, location_id)
);

-- Preço da manutenção conforme os dias desde o último atendimento de cílios
-- (ex.: até 15 dias = R$ 90; até 21 dias = R$ 110). Acima do maior limite vale o preço base.
create table public.service_price_tiers (
  id          uuid primary key default gen_random_uuid(),
  service_id  uuid not null references public.services (id) on delete cascade,
  max_days    integer not null check (max_days > 0),
  price_cents integer not null check (price_cents >= 0),
  unique (service_id, max_days)
);

-- =============================================================================
-- 3. AGENDA
-- =============================================================================
create table public.working_hours (
  id              uuid primary key default gen_random_uuid(),
  professional_id uuid not null references public.professionals (id) on delete cascade,
  location_id     uuid not null references public.locations (id) on delete cascade,
  weekday         smallint not null check (weekday between 0 and 6),  -- 0 = domingo
  start_time      time not null,
  end_time        time not null check (end_time > start_time)
);
create index on public.working_hours (location_id, weekday);

create table public.schedule_blocks (
  id              uuid primary key default gen_random_uuid(),
  professional_id uuid not null references public.professionals (id) on delete cascade,
  location_id     uuid references public.locations (id) on delete cascade,  -- null = todos os locais
  starts_at       timestamptz not null,
  ends_at         timestamptz not null check (ends_at > starts_at),
  reason          text,
  created_by      uuid references public.profiles (id),
  created_at      timestamptz not null default now()
);
create index on public.schedule_blocks using gist (tstzrange(starts_at, ends_at));

-- Faixas exclusivas para assinantes (Fase 3)
create table public.reserved_windows (
  id              uuid primary key default gen_random_uuid(),
  professional_id uuid not null references public.professionals (id) on delete cascade,
  location_id     uuid references public.locations (id) on delete cascade,
  weekday         smallint check (weekday between 0 and 6),
  specific_date   date,
  start_time      time not null,
  end_time        time not null check (end_time > start_time),
  check ((weekday is null) <> (specific_date is null))
);

-- =============================================================================
-- 4. CLUBE DE ASSINATURA (Fase 2 — tabelas já criadas para o agendamento usar créditos)
-- =============================================================================
create table public.plans (
  id                              uuid primary key default gen_random_uuid(),
  name                            text not null,
  slug                            text not null unique,
  description                     text,
  icon                            text default 'crown',
  highlight                       boolean not null default false,
  price_cents                     integer not null check (price_cents >= 0),      -- valor mensal
  compare_price_cents             integer,          -- quanto a cliente gastaria como avulsa/mês (comparativo de economia)
  quarterly_discount_pct          integer check (quarterly_discount_pct between 0 and 100),   -- null = não oferece
  semiannual_discount_pct         integer check (semiannual_discount_pct between 0 and 100),
  sessions_per_cycle              integer not null default 1 check (sessions_per_cycle >= 0),  -- manutenções por mês
  extras_per_cycle                integer not null default 0 check (extras_per_cycle >= 0),    -- serviços extras por mês
  max_subscribers                 integer,                                        -- vagas
  setup_fee_cents                 integer not null default 0,                     -- aplicação/adesão
  setup_included_after_months     integer,          -- adesão grátis se aceitar fidelidade de N meses
  min_commitment_months           integer not null default 0,
  early_cancel_fee_mode           text not null default 'proportional' check (early_cancel_fee_mode in ('none', 'proportional', 'fixed')),
  early_cancel_fee_base_cents     integer not null default 0,
  rollover_cycles                 integer not null default 0 check (rollover_cycles between 0 and 1),
  min_days_between_sessions       integer not null default 12,
  outside_discount_pct            integer not null default 0 check (outside_discount_pct between 0 and 100),
  priority_advance_days           integer,          -- null = usa configuração geral de assinante
  removal_every_months            integer,          -- remoção + nova aplicação a cada N meses
  removal_discount_pct            integer not null default 0,
  active                          boolean not null default true,
  sort_order                      integer not null default 0,
  created_at                      timestamptz not null default now(),
  updated_at                      timestamptz not null default now()
);
create trigger trg_plans_touch before update on public.plans
  for each row execute function public.touch_updated_at();

create table public.plan_services (
  plan_id     uuid not null references public.plans (id) on delete cascade,
  service_id  uuid not null references public.services (id) on delete cascade,
  credit_type public.credit_type not null,
  primary key (plan_id, service_id)
);

create table public.plan_locations (
  plan_id     uuid not null references public.plans (id) on delete cascade,
  location_id uuid not null references public.locations (id) on delete cascade,
  primary key (plan_id, location_id)
);

create table public.subscriptions (
  id                      uuid primary key default gen_random_uuid(),
  client_id               uuid not null references public.profiles (id) on delete cascade,
  plan_id                 uuid not null references public.plans (id),
  billing_cycle           public.billing_cycle not null default 'monthly',
  status                  public.subscription_status not null default 'awaiting_payment',
  payment_method          public.payment_method,
  gateway                 text default 'asaas',
  gateway_subscription_id text unique,
  started_at              timestamptz,
  commitment_ends_at      date,
  next_billing_date       date,
  past_due_since          date,
  pending_plan_id         uuid references public.plans (id),   -- troca agendada p/ o próximo ciclo
  paused_from             date,
  paused_until            date,
  pause_days_used_year    integer not null default 0,
  cancelled_at            timestamptz,
  cancel_reason           text,
  terms_consent_id        uuid references public.consents (id),
  created_at              timestamptz not null default now(),
  updated_at              timestamptz not null default now()
);
-- No máximo uma assinatura "viva" por cliente
create unique index subscriptions_one_live_per_client on public.subscriptions (client_id)
  where status <> 'cancelled';
create trigger trg_subscriptions_touch before update on public.subscriptions
  for each row execute function public.touch_updated_at();

create table public.charges (
  id                 uuid primary key default gen_random_uuid(),
  client_id          uuid not null references public.profiles (id) on delete cascade,
  subscription_id    uuid references public.subscriptions (id) on delete set null,
  appointment_id     uuid,                                   -- FK adicionada após appointments
  kind               public.charge_kind not null,
  gateway_charge_id  text unique,
  amount_cents       integer not null check (amount_cents >= 0),
  net_amount_cents   integer,
  due_date           date not null,
  status             public.charge_status not null default 'pending',
  payment_method     public.payment_method,
  paid_at            timestamptz,
  invoice_url        text,
  attempts           integer not null default 0,
  created_at         timestamptz not null default now()
);
create index on public.charges (subscription_id, due_date desc);
create index on public.charges (status, due_date);

create table public.subscription_cycles (
  id              uuid primary key default gen_random_uuid(),
  subscription_id uuid not null references public.subscriptions (id) on delete cascade,
  period_start    date not null,
  period_end      date not null check (period_end > period_start),   -- exclusivo
  charge_id       uuid unique references public.charges (id),
  closed_at       timestamptz,
  unique (subscription_id, period_start)
);

-- Créditos de sessão: UMA LINHA POR CRÉDITO (saldo = contagem; auditável)
create table public.session_credits (
  id              uuid primary key default gen_random_uuid(),
  subscription_id uuid not null references public.subscriptions (id) on delete cascade,
  cycle_id        uuid references public.subscription_cycles (id) on delete cascade,
  type            public.credit_type not null default 'maintenance',
  source          public.credit_source not null default 'plan',
  status          public.credit_status not null default 'available',
  appointment_id  uuid unique,                              -- FK adicionada após appointments
  expires_at      timestamptz not null,
  note            text,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  -- reservado/usado aponta para o agendamento; disponível/expirado não
  check (status <> 'reserved' or appointment_id is not null),
  check (status not in ('available', 'expired') or appointment_id is null)
);
create index on public.session_credits (subscription_id, status, expires_at);
create trigger trg_credits_touch before update on public.session_credits
  for each row execute function public.touch_updated_at();

create table public.subscription_events (
  id              bigserial primary key,
  subscription_id uuid not null references public.subscriptions (id) on delete cascade,
  type            text not null,
  data            jsonb not null default '{}',
  actor_id        uuid,
  actor_kind      text not null default 'system' check (actor_kind in ('client', 'admin', 'system', 'gateway')),
  created_at      timestamptz not null default now()
);
create index on public.subscription_events (subscription_id, created_at desc);

create table public.pause_requests (
  id              uuid primary key default gen_random_uuid(),
  subscription_id uuid not null references public.subscriptions (id) on delete cascade,
  starts_on       date not null,
  ends_on         date not null check (ends_on > starts_on),
  reason          text,
  status          text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  decided_by      uuid references public.profiles (id),
  decided_at      timestamptz,
  created_at      timestamptz not null default now()
);

create table public.cancellation_surveys (
  id                     uuid primary key default gen_random_uuid(),
  subscription_id        uuid not null references public.subscriptions (id) on delete cascade,
  reason                 text not null,
  comment                text,
  retention_offer        text,
  retention_accepted     boolean not null default false,
  created_at             timestamptz not null default now()
);

-- Idempotência dos webhooks: o mesmo evento nunca é processado duas vezes
create table public.webhook_events (
  id           bigserial primary key,
  provider     text not null,
  event_id     text not null,
  event_type   text,
  payload      jsonb not null,
  received_at  timestamptz not null default now(),
  processed_at timestamptz,
  error        text,
  unique (provider, event_id)
);

-- =============================================================================
-- 5. AGENDAMENTOS
-- =============================================================================
create table public.appointments (
  id                    uuid primary key default gen_random_uuid(),
  client_id             uuid not null references public.profiles (id) on delete cascade,
  professional_id       uuid not null references public.professionals (id),
  location_id           uuid not null references public.locations (id),
  service_id            uuid not null references public.services (id),
  starts_at             timestamptz not null,
  ends_at               timestamptz not null check (ends_at > starts_at),
  blocked_until         timestamptz not null check (blocked_until >= ends_at),  -- fim + intervalo de higienização
  status                public.appointment_status not null default 'pending',
  source                public.appointment_source not null default 'online',
  price_cents           integer not null default 0 check (price_cents >= 0),     -- preço de tabela aplicado
  discount_cents        integer not null default 0 check (discount_cents >= 0),
  coupon_id             uuid,
  deposit_cents         integer not null default 0,
  deposit_status        public.deposit_status not null default 'not_required',
  subscription_id       uuid references public.subscriptions (id) on delete set null,
  paid_cents            integer,                                                 -- valor recebido no dia
  payment_method        public.payment_method,
  presence_confirmed_at timestamptz,
  cancelled_at          timestamptz,
  cancelled_by          uuid references public.profiles (id),
  cancel_reason         text,
  late_cancel           boolean not null default false,
  client_notes          text,
  admin_notes           text,
  created_by            uuid references public.profiles (id),
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now(),
  -- BLOQUEIO TRANSACIONAL: dois agendamentos ativos da mesma profissional
  -- nunca se sobrepõem (incluindo o intervalo de higienização).
  constraint appointments_no_overlap exclude using gist (
    professional_id with =,
    tstzrange(starts_at, blocked_until, '[)') with &&
  ) where (status in ('pending', 'confirmed'))
);
create index on public.appointments (client_id, starts_at desc);
create index on public.appointments (starts_at);
create index on public.appointments (status) where status = 'pending';
create trigger trg_appointments_touch before update on public.appointments
  for each row execute function public.touch_updated_at();

alter table public.session_credits
  add constraint session_credits_appointment_fk foreign key (appointment_id)
  references public.appointments (id) on delete set null;
alter table public.charges
  add constraint charges_appointment_fk foreign key (appointment_id)
  references public.appointments (id) on delete set null;

create table public.appointment_status_history (
  id             bigserial primary key,
  appointment_id uuid not null references public.appointments (id) on delete cascade,
  from_status    public.appointment_status,
  to_status      public.appointment_status not null,
  actor_id       uuid,
  note           text,
  created_at     timestamptz not null default now()
);
create index on public.appointment_status_history (appointment_id);

create table public.waitlist_entries (
  id          uuid primary key default gen_random_uuid(),
  client_id   uuid not null references public.profiles (id) on delete cascade,
  location_id uuid not null references public.locations (id) on delete cascade,
  service_id  uuid not null references public.services (id) on delete cascade,
  desired_date date not null,
  is_subscriber boolean not null default false,
  status      text not null default 'waiting' check (status in ('waiting', 'notified', 'booked', 'expired')),
  notified_at timestamptz,
  created_at  timestamptz not null default now(),
  unique (client_id, location_id, service_id, desired_date)
);

-- =============================================================================
-- 6. PRONTUÁRIO (Fase 2)
-- =============================================================================
create table public.lash_mappings (
  id              uuid primary key default gen_random_uuid(),
  appointment_id  uuid not null unique references public.appointments (id) on delete cascade,
  technique       text,
  curl            text,                 -- C, CC, D, L, M...
  thickness       text,                 -- 0.05, 0.07, 0.10...
  lengths         jsonb not null default '{}',   -- {"interno":"8","meio":"10","externo":"12"}
  glue_item_id    uuid,                 -- inventory_items
  notes           text,
  reactions       text,
  created_at      timestamptz not null default now()
);

create table public.appointment_photos (
  id                 uuid primary key default gen_random_uuid(),
  appointment_id     uuid not null references public.appointments (id) on delete cascade,
  client_id          uuid not null references public.profiles (id) on delete cascade,
  storage_path       text not null,     -- bucket privado client-photos
  kind               text not null check (kind in ('before', 'after')),
  publish_authorized boolean not null default false,
  created_at         timestamptz not null default now()
);

create table public.gallery_items (
  id          uuid primary key default gen_random_uuid(),
  photo_id    uuid references public.appointment_photos (id) on delete cascade,
  public_path text not null,            -- cópia otimizada no bucket público
  caption     text,
  published   boolean not null default true,
  sort_order  integer not null default 0,
  created_at  timestamptz not null default now()
);

create table public.reviews (
  id             uuid primary key default gen_random_uuid(),
  appointment_id uuid unique references public.appointments (id) on delete set null,
  client_id      uuid references public.profiles (id) on delete set null,
  author_name    text not null,
  rating         smallint not null check (rating between 1 and 5),
  body           text,
  published      boolean not null default false,
  created_at     timestamptz not null default now()
);

-- =============================================================================
-- 7. FINANCEIRO
-- =============================================================================
create table public.finance_categories (
  id         uuid primary key default gen_random_uuid(),
  type       public.tx_type not null,
  name       text not null,
  system_key text unique,               -- categorias usadas pelos lançamentos automáticos
  active     boolean not null default true,
  unique (type, name)
);

-- Taxas por forma de pagamento (maquininha / gateway) para calcular o líquido
create table public.payment_method_fees (
  id           uuid primary key default gen_random_uuid(),
  method       public.payment_method not null,
  installments integer not null default 1,
  fee_pct      numeric(5, 2) not null default 0,
  fee_fixed_cents integer not null default 0,
  unique (method, installments)
);

create table public.recurring_expenses (
  id           uuid primary key default gen_random_uuid(),
  description  text not null,
  category_id  uuid not null references public.finance_categories (id),
  amount_cents integer not null check (amount_cents > 0),
  due_day      smallint not null check (due_day between 1 and 28),
  location_id  uuid references public.locations (id),
  active       boolean not null default true,
  created_at   timestamptz not null default now()
);

create table public.inventory_items (
  id                    uuid primary key default gen_random_uuid(),
  name                  text not null,
  category              text not null,
  attributes            jsonb not null default '{}',
  unit                  text not null default 'un',
  quantity              numeric(12, 2) not null default 0,
  min_quantity          numeric(12, 2) not null default 0,
  shelf_life_open_days  integer,
  unit_cost_cents       integer not null default 0,
  active                boolean not null default true,
  created_at            timestamptz not null default now()
);

create table public.inventory_lots (
  id         uuid primary key default gen_random_uuid(),
  item_id    uuid not null references public.inventory_items (id) on delete cascade,
  opened_at  date not null default current_date,
  expires_at date,
  finished_at date
);

create table public.inventory_purchases (
  id          uuid primary key default gen_random_uuid(),
  supplier    text,
  purchased_on date not null default current_date,
  total_cents integer not null check (total_cents >= 0),
  notes       text,
  created_by  uuid references public.profiles (id),
  created_at  timestamptz not null default now()
);

create table public.inventory_movements (
  id          uuid primary key default gen_random_uuid(),
  item_id     uuid not null references public.inventory_items (id) on delete cascade,
  purchase_id uuid references public.inventory_purchases (id) on delete cascade,
  appointment_id uuid references public.appointments (id) on delete set null,
  quantity    numeric(12, 2) not null,       -- + entrada, - saída
  unit_cost_cents integer,
  reason      text not null check (reason in ('purchase', 'use', 'adjustment', 'loss')),
  created_at  timestamptz not null default now()
);

create table public.transactions (
  id                   uuid primary key default gen_random_uuid(),
  type                 public.tx_type not null,
  category_id          uuid not null references public.finance_categories (id),
  source               public.tx_source not null default 'manual',
  description          text,
  amount_cents         integer not null check (amount_cents >= 0),   -- bruto
  fee_cents            integer not null default 0 check (fee_cents >= 0),
  net_cents            integer generated always as (amount_cents - fee_cents) stored,
  payment_method       public.payment_method,
  installments         integer not null default 1,
  status               public.tx_status not null default 'paid',
  occurred_on          date not null default (now() at time zone 'America/Sao_Paulo')::date,
  due_on               date,
  paid_at              timestamptz,
  location_id          uuid references public.locations (id),
  client_id            uuid references public.profiles (id) on delete set null,
  appointment_id       uuid references public.appointments (id) on delete set null,
  charge_id            uuid references public.charges (id) on delete set null,
  inventory_purchase_id uuid references public.inventory_purchases (id) on delete cascade,
  recurring_expense_id uuid references public.recurring_expenses (id) on delete set null,
  competence           date,                 -- mês de competência da despesa fixa
  created_by           uuid references public.profiles (id),
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now()
);
-- SEM DUPLICIDADE: cada origem automática gera no máximo um lançamento
create unique index tx_unique_appointment on public.transactions (appointment_id, source)
  where appointment_id is not null and source in ('appointment_deposit', 'appointment_payment', 'deposit_refund');
create unique index tx_unique_charge on public.transactions (charge_id, source)
  where charge_id is not null;
create unique index tx_unique_purchase on public.transactions (inventory_purchase_id)
  where inventory_purchase_id is not null;
create unique index tx_unique_recurring on public.transactions (recurring_expense_id, competence)
  where recurring_expense_id is not null;
create index on public.transactions (occurred_on);
create index on public.transactions (status, due_on) where status = 'pending';
create trigger trg_tx_touch before update on public.transactions
  for each row execute function public.touch_updated_at();

create table public.revenue_goals (
  month          date primary key check (extract(day from month) = 1),
  target_cents   integer not null check (target_cents > 0)
);

-- =============================================================================
-- 8. RELACIONAMENTO E MARKETING
-- =============================================================================
create table public.message_templates (
  key         text primary key,
  title       text not null,
  channels    public.notification_channel[] not null default '{whatsapp}',
  is_marketing boolean not null default false,   -- só envia para quem aceitou marketing
  subject     text,
  body        text not null,
  active      boolean not null default true,
  updated_at  timestamptz not null default now()
);

-- Fila de mensagens. Fase 1: WhatsApp fica "awaiting_click" (a ADM toca no link wa.me).
-- Com a API do WhatsApp (Fase 3), um worker envia e marca "sent".
create table public.notifications_outbox (
  id             uuid primary key default gen_random_uuid(),
  client_id      uuid references public.profiles (id) on delete cascade,
  template_key   text references public.message_templates (key) on delete set null,
  channel        public.notification_channel not null,
  to_address     text,                         -- telefone E.164 ou e-mail
  subject        text,
  body           text not null,
  appointment_id uuid references public.appointments (id) on delete cascade,
  scheduled_for  timestamptz not null default now(),
  status         public.notification_status not null default 'pending',
  dedupe_key     text unique,                  -- evita mensagem repetida
  attempts       integer not null default 0,
  last_error     text,
  sent_at        timestamptz,
  created_at     timestamptz not null default now()
);
create index on public.notifications_outbox (status, scheduled_for);

create table public.campaigns (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  filter      jsonb not null default '{}',
  body        text not null,
  created_by  uuid references public.profiles (id),
  created_at  timestamptz not null default now()
);

create table public.loyalty_settings (
  id                       smallint primary key default 1 check (id = 1),
  enabled                  boolean not null default false,
  mode                     text not null default 'stamps' check (mode in ('points', 'stamps')),
  points_per_real          numeric(6, 2) not null default 1,
  stamps_for_reward        integer not null default 10,
  subscriber_multiplier    numeric(4, 2) not null default 2
);

create table public.loyalty_ledger (
  id             bigserial primary key,
  client_id      uuid not null references public.profiles (id) on delete cascade,
  points         integer not null,
  reason         text not null,
  appointment_id uuid references public.appointments (id) on delete set null,
  created_at     timestamptz not null default now(),
  unique (appointment_id, reason)
);

create table public.coupons (
  id                uuid primary key default gen_random_uuid(),
  code              text not null unique check (code = upper(code)),
  description       text,
  discount_type     text not null check (discount_type in ('percent', 'fixed')),
  discount_value    integer not null check (discount_value > 0),   -- % ou centavos
  valid_from        date,
  valid_until       date,
  max_uses          integer,
  max_uses_per_client integer default 1,
  applies_to        text not null default 'services' check (applies_to in ('services', 'subscription_first_month', 'all')),
  birthday_only     boolean not null default false,
  active            boolean not null default true,
  created_at        timestamptz not null default now()
);
alter table public.appointments
  add constraint appointments_coupon_fk foreign key (coupon_id) references public.coupons (id);

create table public.coupon_redemptions (
  id             uuid primary key default gen_random_uuid(),
  coupon_id      uuid not null references public.coupons (id) on delete cascade,
  client_id      uuid not null references public.profiles (id) on delete cascade,
  appointment_id uuid references public.appointments (id) on delete set null,
  subscription_id uuid references public.subscriptions (id) on delete set null,
  discount_cents integer not null,
  created_at     timestamptz not null default now()
);

create table public.referrals (
  id             uuid primary key default gen_random_uuid(),
  referrer_id    uuid not null references public.profiles (id) on delete cascade,
  referred_id    uuid not null unique references public.profiles (id) on delete cascade,
  status         text not null default 'pending' check (status in ('pending', 'qualified', 'rewarded')),
  rewarded_at    timestamptz,
  created_at     timestamptz not null default now()
);

-- =============================================================================
-- 9. AUDITORIA
-- =============================================================================
create table public.audit_log (
  id         bigserial primary key,
  actor_id   uuid,
  action     text not null,          -- INSERT / UPDATE / DELETE / nome da ação
  entity     text not null,
  entity_id  text,
  before     jsonb,
  after      jsonb,
  created_at timestamptz not null default now()
);
create index on public.audit_log (entity, entity_id);
create index on public.audit_log (created_at desc);
