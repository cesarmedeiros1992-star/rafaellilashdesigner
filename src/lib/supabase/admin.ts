import "server-only";
import { createClient } from "@supabase/supabase-js";
import { env, serverEnv } from "@/lib/env";

/**
 * Cliente com a SERVICE ROLE (ignora RLS). Use SOMENTE no servidor e apenas
 * depois de autenticar/autorizar quem pediu: webhooks, cron, registro de
 * consentimentos (com IP) e exclusão de conta (LGPD).
 */
export function createAdminClient() {
  const key = serverEnv().serviceRoleKey;
  if (!key) throw new Error("SUPABASE_SERVICE_ROLE_KEY não configurada");
  return createClient(env.supabaseUrl, key, { auth: { persistSession: false, autoRefreshToken: false } });
}
