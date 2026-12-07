import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isCronAuthorized } from "@/lib/cron-auth";

/**
 * Rotina diária (lembretes, inadimplência, créditos vencidos, despesas fixas…).
 * Normalmente roda pelo pg_cron do Supabase; esta rota é a alternativa via Vercel Cron.
 * A função é idempotente: rodar duas vezes no mesmo dia não duplica nada.
 */
export async function GET(req: Request) {
  if (!isCronAuthorized(req)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { data, error } = await createAdminClient().rpc("run_daily_jobs");
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true, result: data });
}
