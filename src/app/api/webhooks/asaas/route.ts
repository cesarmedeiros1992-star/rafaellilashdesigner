import { NextResponse } from "next/server";

/**
 * Webhook do Asaas — FASE 2 (cobrança recorrente do Clube).
 *
 * Contrato já preparado no banco:
 *  1. Validar o header "asaas-access-token" contra ASAAS_WEBHOOK_TOKEN (tempo constante).
 *  2. Gravar o evento em webhook_events (unique provider+event_id) → evento repetido é ignorado (idempotência).
 *  3. PAYMENT_RECEIVED / PAYMENT_CONFIRMED → localizar charges.gateway_charge_id e chamar
 *     public.subscription_payment_confirmed(charge_id, paid_at, net_cents, method) — também idempotente.
 *  4. PAYMENT_OVERDUE / PAYMENT_REFUNDED / SUBSCRIPTION_DELETED → atualizar charges/subscriptions.
 *  5. Responder 200 rápido; erros vão para webhook_events.error para reprocessamento.
 *
 * Enquanto a Fase 2 não estiver ativa, a rota responde 503 para o Asaas tentar de novo depois
 * (ele reenvia por até alguns dias), sem perder eventos.
 */
export async function POST() {
  return NextResponse.json({ error: "Integração Asaas ainda não ativada (Fase 2)." }, { status: 503 });
}
