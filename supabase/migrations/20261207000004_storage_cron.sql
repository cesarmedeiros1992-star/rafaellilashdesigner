-- =============================================================================
-- Storage (fotos) e rotinas automáticas (pg_cron)
-- Os blocos verificam se o recurso existe, para a migração rodar também
-- num Postgres local de testes.
-- =============================================================================

-- ---------- Storage ----------------------------------------------------------
-- public-assets: logo, fotos de serviços e galeria AUTORIZADA (leitura pública)
-- client-photos: antes/depois e documentos (PRIVADO; acesso por URL assinada)
do $$
begin
  if exists (select 1 from information_schema.schemata where schema_name = 'storage') then
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    values ('public-assets', 'public-assets', true, 5242880, array['image/jpeg', 'image/png', 'image/webp', 'image/svg+xml']),
           ('client-photos', 'client-photos', false, 10485760, array['image/jpeg', 'image/png', 'image/webp', 'image/heic'])
    on conflict (id) do nothing;

    execute $p$create policy "public-assets leitura" on storage.objects for select
               using (bucket_id = 'public-assets')$p$;
    execute $p$create policy "public-assets escrita ADM" on storage.objects for all to authenticated
               using (bucket_id = 'public-assets' and public.is_admin())
               with check (bucket_id = 'public-assets' and public.is_admin())$p$;
    -- Fotos de clientes: caminho "<client_id>/<arquivo>"; cliente lê as próprias, ADM tudo
    execute $p$create policy "client-photos leitura" on storage.objects for select to authenticated
               using (bucket_id = 'client-photos'
                      and (public.is_admin() or (storage.foldername(name))[1] = auth.uid()::text))$p$;
    execute $p$create policy "client-photos escrita ADM" on storage.objects for all to authenticated
               using (bucket_id = 'client-photos' and public.is_admin())
               with check (bucket_id = 'client-photos' and public.is_admin())$p$;
  end if;
end $$;

-- ---------- pg_cron ----------------------------------------------------------
-- Horários em UTC (Brasília = UTC-3).
--   06:00 BRT (09:00 UTC) rotina diária: lembretes, inadimplência, créditos, despesas fixas
-- O envio de e-mails da fila é feito pela rota /api/cron/dispatch (Vercel Cron, a cada 15 min).
do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    perform cron.schedule('lash-daily-jobs', '0 9 * * *', 'select public.run_daily_jobs()');
  else
    raise notice 'pg_cron indisponível: agende public.run_daily_jobs() externamente (ver README).';
  end if;
end $$;
