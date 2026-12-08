import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { asaasConfig, methodFromBillingType, toCents, type AsaasPayment } from "@/lib/asaas";

/**
 * Webhook do Asaas (Clube de Assinatura).
 *  1. Confere o header "asaas-access-token" com ASAAS_WEBHOOK_TOKEN (tempo constante).
 *  2. Grava em webhook_events (único por provider+event_id): evento repetido é ignorado.
 *  3. PAYMENT_CREATED → registra a cobrança do mês (charges).
 *     PAYMENT_CONFIRMED / PAYMENT_RECEIVED → subscription_payment_confirmed (idempotente):
 *       ativa/renova a assinatura, libera as sessões do mês e lança a receita no Financeiro.
 *     PAYMENT_OVERDUE → cobrança vencida, assinatura em atraso.
 *     PAYMENT_REFUNDED / PAYMENT_CHARGEBACK_* → estornada · PAYMENT_DELETED → cancelada.
 *     SUBSCRIPTION_DELETED / SUBSCRIPTION_INACTIVATED → cancelamento (sem multa).
 *  4. Erros ficam em webhook_events.error e a resposta é 500, para o Asaas reenviar.
 */
export const dynamic = "force-dynamic";

type Db = ReturnType<typeof createAdminClient>;
type Body = { id?: string; event?: string; dateCreated?: string; payment?: AsaasPayment; subscription?: { id: string; externalReference?: string | null } };

function tokenOk(received: string | null, expected: string) {
  if (!received || !expected) return false;
  const a = Buffer.from(received), b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function POST(req: Request) {
  const { webhookToken } = asaasConfig();
  if (!webhookToken) return NextResponse.json({ error: "ASAAS_WEBHOOK_TOKEN não configurado" }, { status: 503 });
  if (!tokenOk(req.headers.get("asaas-access-token"), webhookToken)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  let body: Body;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "json inválido" }, { status: 400 });
  }
  const event = body.event ?? "UNKNOWN";
  const eventId = body.id ?? `${event}:${body.payment?.id ?? body.subscription?.id ?? ""}:${body.dateCreated ?? ""}`;

  const db = createAdminClient();
  const { data: inserted, error: insErr } = await db.from("webhook_events")
    .upsert({ provider: "asaas", event_id: eventId, event_type: event, payload: body },
            { onConflict: "provider,event_id", ignoreDuplicates: true })
    .select("id");
  if (insErr) return NextResponse.json({ error: "db" }, { status: 500 });

  let rowId = inserted?.[0]?.id as number | undefined;
  if (!rowId) {
    // Já recebido: só reprocessa se a tentativa anterior falhou
    const { data: prev } = await db.from("webhook_events").select("id, processed_at")
      .eq("provider", "asaas").eq("event_id", eventId).maybeSingle();
    if (!prev || prev.processed_at) return NextResponse.json({ ok: true, duplicate: true });
    rowId = prev.id;
  }

  try {
    await handle(db, event, body);
    await db.from("webhook_events").update({ processed_at: new Date().toISOString(), error: null }).eq("id", rowId);
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error("asaas webhook", event, e);
    await db.from("webhook_events").update({ error: String(e instanceof Error ? e.message : e).slice(0, 500) }).eq("id", rowId);
    return NextResponse.json({ error: "falha ao processar" }, { status: 500 });
  }
}

async function handle(db: Db, event: string, body: Body) {
  if (event.startsWith("PAYMENT_") && body.payment) {
    const p = body.payment;
    switch (event) {
      case "PAYMENT_CREATED":
      case "PAYMENT_UPDATED":
        await ensureCharge(db, p);
        return;
      case "PAYMENT_CONFIRMED":
      case "PAYMENT_RECEIVED": {
        const charge = await ensureCharge(db, p);
        if (!charge) return;
        const paid = p.confirmedDate || p.paymentDate || p.clientPaymentDate;
        const { error } = await db.rpc("subscription_payment_confirmed", {
          p_charge_id: charge.id,
          p_paid_at: paid ? `${paid}T12:00:00-03:00` : new Date().toISOString(),
          p_net_cents: toCents(p.netValue),
          p_method: methodFromBillingType(p.billingType),
        });
        if (error) throw new Error(error.message);
        return;
      }
      case "PAYMENT_OVERDUE": {
        const charge = await ensureCharge(db, p);
        if (!charge || charge.status === "paid") return;
        await db.from("charges").update({ status: "overdue" }).eq("id", charge.id).in("status", ["pending", "failed"]);
        if (charge.subscription_id) {
          await db.from("subscriptions").update({ status: "past_due", past_due_since: p.dueDate })
            .eq("id", charge.subscription_id).eq("status", "active");
        }
        return;
      }
      case "PAYMENT_CREDIT_CARD_CAPTURE_REFUSED":
      case "PAYMENT_REPROVED_BY_RISK_ANALYSIS":
        await db.from("charges").update({ status: "failed" }).eq("gateway_charge_id", p.id).in("status", ["pending", "overdue"]);
        return;
      case "PAYMENT_REFUNDED":
      case "PAYMENT_PARTIALLY_REFUNDED":
      case "PAYMENT_CHARGEBACK_REQUESTED":
        await db.from("charges").update({ status: "refunded" }).eq("gateway_charge_id", p.id);
        return;
      case "PAYMENT_DELETED":
        await db.from("charges").update({ status: "cancelled" }).eq("gateway_charge_id", p.id).neq("status", "paid");
        return;
      default:
        return; // outros eventos: só ficam registrados
    }
  }

  if ((event === "SUBSCRIPTION_DELETED" || event === "SUBSCRIPTION_INACTIVATED") && body.subscription) {
    const { data: sub } = await db.from("subscriptions").select("id, status")
      .eq("gateway_subscription_id", body.subscription.id).maybeSingle();
    if (!sub || sub.status === "cancelled") return;
    const { error } = await db.rpc("schedule_subscription_cancel", {
      p_subscription_id: sub.id, p_reason: "Assinatura encerrada no Asaas", p_actor_kind: "system", p_actor_id: null,
    });
    if (error) throw new Error(error.message);
  }
}

/** Acha (ou cria) a cobrança do banco que corresponde ao pagamento do Asaas. */
async function ensureCharge(db: Db, p: AsaasPayment) {
  const { data: existing } = await db.from("charges").select("id, status, subscription_id").eq("gateway_charge_id", p.id).maybeSingle();
  if (existing) {
    if (p.invoiceUrl && existing.status !== "paid") {
      await db.from("charges").update({ invoice_url: p.invoiceUrl, due_date: p.dueDate, amount_cents: Math.round(p.value * 100) }).eq("id", existing.id);
    }
    return existing;
  }
  if (!p.subscription) return null; // cobrança avulsa criada fora do app: ignora
  const { data: sub } = await db.from("subscriptions").select("id, client_id")
    .eq("gateway_subscription_id", p.subscription).maybeSingle();
  if (!sub) throw new Error(`assinatura ${p.subscription} ainda não registrada`); // Asaas reenvia
  const { error } = await db.from("charges").upsert({
    client_id: sub.client_id, subscription_id: sub.id, kind: "subscription", gateway_charge_id: p.id,
    amount_cents: Math.round(p.value * 100), due_date: p.dueDate, status: "pending",
    payment_method: methodFromBillingType(p.billingType), invoice_url: p.invoiceUrl ?? null,
  }, { onConflict: "gateway_charge_id", ignoreDuplicates: true });
  if (error) throw new Error(error.message);
  const { data: created } = await db.from("charges").select("id, status, subscription_id").eq("gateway_charge_id", p.id).single();
  return created;
}
