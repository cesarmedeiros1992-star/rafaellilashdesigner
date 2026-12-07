-- =============================================================================
-- Permissões da API (Data API / PostgREST)
-- Projetos novos do Supabase podem ser criados SEM expor tabelas novas à API
-- automaticamente. Concedemos o acesso de forma explícita; quem decide o que cada
-- pessoa vê ou altera são as políticas de RLS (20261207000003_rls.sql), ativas em
-- TODAS as tabelas.
-- =============================================================================
grant usage on schema public to anon, authenticated, service_role;
grant select, insert, update, delete on all tables in schema public to anon, authenticated, service_role;
grant usage, select on all sequences in schema public to anon, authenticated, service_role;

-- Tabelas criadas no futuro herdam o mesmo comportamento
alter default privileges in schema public grant select, insert, update, delete on tables to anon, authenticated, service_role;
alter default privileges in schema public grant usage, select on sequences to anon, authenticated, service_role;
