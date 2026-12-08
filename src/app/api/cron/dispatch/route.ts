import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isCronAuthorized } from "@/lib/cron-auth";
import { sendEmail } from "@/lib/email/resend";
import { isPlaceholderEmail } from "@/lib/client-email";

const BATCH = 50;
const MAX_ATTEMPTS = 5;

/**
 * Envia os e-mails da fila (notifications_outbox) cujo horário chegou.
 * Cada item é "travado" incrementando attempts com update condicional (trava
 * otimista), para que duas execuções simultâneas não enviem o mesmo e-mail. WhatsApp fica "awaiting_click" no painel (Fase 1).
 */
export async function GET(req: Request) {
  if (!isCronAuthorized(req)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const db = createAdminClient();
  // Clube: encerra cancelamentos agendados cujo mês pago terminou (idempotente; também roda no pg_cron)
  await db.rpc("finish_scheduled_cancellations");
  const { data: items, error } = await db.from("notifications_outbox")
    .select("id, to_address, subject, body, attempts")
    .eq("channel", "email").eq("status", "pending").lte("scheduled_for", new Date().toISOString())
    .lt("attempts", MAX_ATTEMPTS).order("scheduled_for").limit(BATCH);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  let sent = 0, failed = 0, skipped = 0;
  for (const m of items ?? []) {
    // Trava otimista: só segue quem conseguir incrementar attempts a partir do valor lido
    const { data: locked } = await db.from("notifications_outbox").update({ attempts: m.attempts + 1 })
      .eq("id", m.id).eq("attempts", m.attempts).eq("status", "pending").select("id");
    if (!locked?.length) { skipped++; continue; }
    if (!m.to_address || isPlaceholderEmail(m.to_address)) {
      await db.from("notifications_outbox").update({ status: "skipped", last_error: "sem e-mail" }).eq("id", m.id);
      skipped++; continue;
    }
    try {
      await sendEmail(m.to_address, m.subject ?? "Rafaelli Ribeiro Lash Designer", m.body);
      await db.from("notifications_outbox").update({ status: "sent", sent_at: new Date().toISOString(), last_error: null }).eq("id", m.id);
      sent++;
    } catch (e) {
      const last = m.attempts + 1 >= MAX_ATTEMPTS;
      await db.from("notifications_outbox").update({ status: last ? "failed" : "pending", last_error: String(e).slice(0, 300) }).eq("id", m.id);
      failed++;
    }
  }
  return NextResponse.json({ ok: true, sent, failed, skipped });
}
