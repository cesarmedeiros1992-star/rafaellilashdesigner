-- =============================================================================
-- Row Level Security
-- Regra geral: cliente vê só o que é dela; ADM vê tudo; escritas sensíveis
-- passam pelas funções (SECURITY DEFINER), nunca por INSERT/UPDATE direto.
-- =============================================================================

do $$
declare t text;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t);
    -- ADM: acesso total em todas as tabelas
    execute format('create policy admin_all on public.%I for all to authenticated
                    using (public.is_admin()) with check (public.is_admin())', t);
  end loop;
end $$;

-- ---------- Conteúdo público (site) -----------------------------------------
create policy public_read on public.studio_settings    for select to anon, authenticated using (true);
create policy public_read on public.locations          for select to anon, authenticated using (active);
create policy public_read on public.service_categories for select to anon, authenticated using (true);
create policy public_read on public.services           for select to anon, authenticated using (active);
create policy public_read on public.service_locations  for select to anon, authenticated using (true);
create policy public_read on public.service_price_tiers for select to anon, authenticated using (true);
create policy public_read on public.plans              for select to anon, authenticated using (active);
create policy public_read on public.plan_services      for select to anon, authenticated using (true);
create policy public_read on public.plan_locations     for select to anon, authenticated using (true);
create policy public_read on public.professionals      for select to anon, authenticated using (active);
create policy public_read on public.working_hours      for select to anon, authenticated using (true);
create policy public_read on public.gallery_items      for select to anon, authenticated using (published);
create policy public_read on public.reviews            for select to anon, authenticated using (published);

-- ---------- Dados da própria cliente ----------------------------------------
create policy own_read   on public.profiles for select to authenticated using (id = auth.uid());
-- Colunas protegidas são preservadas pelo trigger _guard_profile_columns
create policy own_update on public.profiles for update to authenticated
  using (id = auth.uid() and deleted_at is null) with check (id = auth.uid());

create policy own_read on public.consents      for select to authenticated using (client_id = auth.uid());
create policy own_read on public.anamneses     for select to authenticated using (client_id = auth.uid());
create policy own_read on public.appointments  for select to authenticated using (client_id = auth.uid());
create policy own_read on public.appointment_status_history for select to authenticated
  using (exists (select 1 from public.appointments a where a.id = appointment_id and a.client_id = auth.uid()));
create policy own_read on public.appointment_photos for select to authenticated using (client_id = auth.uid());
create policy own_read on public.subscriptions for select to authenticated using (client_id = auth.uid());
create policy own_read on public.charges       for select to authenticated using (client_id = auth.uid());
create policy own_read on public.subscription_cycles for select to authenticated
  using (exists (select 1 from public.subscriptions s where s.id = subscription_id and s.client_id = auth.uid()));
create policy own_read on public.session_credits for select to authenticated
  using (exists (select 1 from public.subscriptions s where s.id = subscription_id and s.client_id = auth.uid()));
create policy own_read on public.subscription_events for select to authenticated
  using (exists (select 1 from public.subscriptions s where s.id = subscription_id and s.client_id = auth.uid()));
create policy own_read on public.pause_requests for select to authenticated
  using (exists (select 1 from public.subscriptions s where s.id = subscription_id and s.client_id = auth.uid()));
create policy own_read on public.loyalty_ledger for select to authenticated using (client_id = auth.uid());
create policy own_read on public.referrals      for select to authenticated using (referrer_id = auth.uid() or referred_id = auth.uid());
create policy public_read on public.loyalty_settings for select to anon, authenticated using (true);

-- Lista de espera: a cliente gerencia as próprias inscrições
create policy own_read   on public.waitlist_entries for select to authenticated using (client_id = auth.uid());
create policy own_insert on public.waitlist_entries for insert to authenticated with check (client_id = auth.uid());
create policy own_delete on public.waitlist_entries for delete to authenticated using (client_id = auth.uid());

-- Tabelas sem política extra (só ADM via admin_all, ou só service role):
--   staff_invites, schedule_blocks, reserved_windows, lash_mappings, finance_*,
--   transactions, payment_method_fees, recurring_expenses, revenue_goals, inventory_*,
--   message_templates, notifications_outbox, campaigns, coupons, coupon_redemptions,
--   cancellation_surveys, webhook_events, audit_log
-- webhook_events nem a ADM altera pela API:
drop policy admin_all on public.webhook_events;
create policy admin_read on public.webhook_events for select to authenticated using (public.is_admin());
-- audit_log é somente leitura, inclusive para a ADM
drop policy admin_all on public.audit_log;
create policy admin_read on public.audit_log for select to authenticated using (public.is_admin());
