"use server";
/**
 * Clube de Assinatura — contratação online (Asaas) e cancelamento.
 * Mensal, sem fidelidade e sem multa. O preço vem sempre do banco (nunca do navegador).
 */
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getSessionProfile, requireAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { requestMeta } from "@/lib/request";
import { isValidCpf, localIsoDate } from "@/lib/format";
import { isPlaceholderEmail } from "@/lib/client-email";
import {
  AsaasError, createSubscription, deleteSubscription, firstSubscriptionPayment, isAsaasConfigured,
  methodFromBillingType, upsertCustomer,
} from "@/lib/asaas";
import type { ActionResult } from "@/lib/errors";

const checkoutSchema = z.object({
  planId: z.string().uuid(),
  cpf: z.string().refine(isValidCpf, "CPF inválido. Confira os números."),
  method: z.enum(["CREDIT_CARD", "PIX"]),
  acceptTerms: z.literal(true, { message: "É preciso aceitar os termos do Clube." }),
});
export type CheckoutInput = z.input<typeof checkoutSchema>;

/** Cria (ou retoma) a assinatura e devolve o link da página de pagamento do Asaas. */
export async function startClubCheckout(input: CheckoutInput): Promise<ActionResult<{ url: string }>> {
  const parsed = checkoutSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const v = parsed.data;
  if (!isAsaasConfigured()) return { ok: false, error: "O pagamento online ainda não está disponível. Fale com a gente pelo WhatsApp." };

  const profile = await getSessionProfile();
  if (!profile) return { ok: false, error: "Sua sessão expirou. Entre novamente." };
  if (!profile.profile_completed_at) return { ok: false, error: "Complete seu cadastro antes de assinar." };

  const db = createAdminClient();
  const cpf = v.cpf.replace(/\D/g, "");

  const { data: plan } = await db.from("plans").select("id, name, price_cents, max_subscribers, active").eq("id", v.planId).maybeSingle();
  if (!plan || !plan.active) return { ok: false, error: "Este plano não está disponível." };

  // Já tem assinatura viva?
  const { data: live } = await db.from("subscriptions").select("id, status, plan_id, payment_method, gateway_subscription_id")
    .eq("client_id", profile.id).neq("status", "cancelled").maybeSingle();
  if (live && live.status !== "awaiting_payment") {
    return { ok: false, error: "Você já tem uma assinatura. Veja em Minha conta → Assinatura." };
  }
  if (live) {
    // Mesmo plano e mesma forma de pagamento: retoma o link já gerado
    const sameChoice = live.plan_id === plan.id && live.payment_method === methodFromBillingType(v.method);
    if (sameChoice) {
      const { data: ch } = await db.from("charges").select("invoice_url").eq("subscription_id", live.id)
        .eq("status", "pending").not("invoice_url", "is", null).order("due_date").limit(1).maybeSingle();
      if (ch?.invoice_url) return { ok: true, data: { url: ch.invoice_url } };
    }
    // Escolha diferente: descarta a tentativa anterior
    try {
      if (live.gateway_subscription_id) await deleteSubscription(live.gateway_subscription_id);
    } catch (e) {
      console.error("asaas delete (retomada)", e);
      return { ok: false, error: "Não foi possível trocar a opção agora. Tente de novo em instantes." };
    }
    await db.rpc("schedule_subscription_cancel", { p_subscription_id: live.id, p_reason: "Checkout refeito", p_actor_kind: "client", p_actor_id: profile.id });
  }

  // Vagas do plano
  if (plan.max_subscribers) {
    const { count } = await db.from("subscriptions").select("id", { count: "exact", head: true })
      .eq("plan_id", plan.id).neq("status", "cancelled");
    if ((count ?? 0) >= plan.max_subscribers) return { ok: false, error: "As vagas deste plano estão esgotadas no momento. Fale com a gente para entrar na lista de espera." };
  }

  // Aceite dos termos do Clube (versão, data/hora, IP)
  const { ip, userAgent } = await requestMeta();
  const { data: settings } = await db.from("studio_settings").select("club_terms_version").eq("id", 1).maybeSingle();
  const { data: consent, error: consentErr } = await db.from("consents").insert({
    client_id: profile.id, type: "club_terms", version: settings?.club_terms_version ?? 1, ip, user_agent: userAgent,
    details: { plan_id: plan.id, price_cents: plan.price_cents, billing: "monthly", commitment_months: 0 },
  }).select("id").single();
  if (consentErr) return { ok: false, error: "Não foi possível registrar o aceite. Tente novamente." };

  await db.from("profiles").update({ cpf }).eq("id", profile.id);

  try {
    const customer = await upsertCustomer(profile.gateway_customer_id ?? null, {
      name: profile.full_name ?? "Cliente",
      cpfCnpj: cpf,
      email: profile.email && !isPlaceholderEmail(profile.email) ? profile.email : null,
      mobilePhone: profile.whatsapp ? profile.whatsapp.replace(/\D/g, "").replace(/^55(?=\d{10,11}$)/, "") : null,
      externalReference: profile.id,
    });
    if (customer !== profile.gateway_customer_id) await db.from("profiles").update({ gateway_customer_id: customer }).eq("id", profile.id);

    const { data: sub, error: subErr } = await db.from("subscriptions").insert({
      client_id: profile.id, plan_id: plan.id, billing_cycle: "monthly", status: "awaiting_payment",
      payment_method: methodFromBillingType(v.method), gateway: "asaas", terms_consent_id: consent.id,
    }).select("id").single();
    if (subErr) {
      return { ok: false, error: subErr.code === "23505" ? "Você já tem uma assinatura em andamento. Veja em Minha conta → Assinatura." : "Não foi possível iniciar a assinatura." };
    }

    let gatewaySub;
    try {
      gatewaySub = await createSubscription({
        customer, billingType: v.method, valueCents: plan.price_cents, nextDueDate: localIsoDate(),
        description: `Clube Rafaelli Ribeiro Lash — ${plan.name} (mensal)`, externalReference: sub.id,
      });
    } catch (e) {
      await db.from("subscriptions").update({ status: "cancelled", cancelled_at: new Date().toISOString(), cancel_reason: "Falha ao criar no Asaas" }).eq("id", sub.id);
      throw e;
    }
    await db.from("subscriptions").update({ gateway_subscription_id: gatewaySub.id }).eq("id", sub.id);

    const pay = await firstSubscriptionPayment(gatewaySub.id);
    if (!pay?.invoiceUrl) return { ok: false, error: "A cobrança foi criada, mas o link ainda não ficou pronto. Atualize a página em alguns segundos." };
    await db.from("charges").upsert({
      client_id: profile.id, subscription_id: sub.id, kind: "subscription", gateway_charge_id: pay.id,
      amount_cents: Math.round(pay.value * 100), due_date: pay.dueDate, status: "pending",
      payment_method: methodFromBillingType(pay.billingType), invoice_url: pay.invoiceUrl,
    }, { onConflict: "gateway_charge_id", ignoreDuplicates: true });

    revalidatePath("/minha-conta/assinatura");
    return { ok: true, data: { url: pay.invoiceUrl } };
  } catch (e) {
    console.error("asaas checkout", e);
    if (e instanceof AsaasError && e.status === 400) return { ok: false, error: `O Asaas recusou os dados: ${e.message}` };
    return { ok: false, error: "Não foi possível abrir o pagamento agora. Tente novamente em instantes." };
  }
}

async function cancel(subscriptionId: string, reason: string, actorKind: "client" | "admin", actorId: string): Promise<ActionResult<{ status: string; cancel_at?: string }>> {
  const db = createAdminClient();
  const { data: sub } = await db.from("subscriptions").select("id, status, gateway_subscription_id").eq("id", subscriptionId).maybeSingle();
  if (!sub || sub.status === "cancelled") return { ok: false, error: "Assinatura não encontrada ou já cancelada." };
  if (sub.gateway_subscription_id) {
    try {
      await deleteSubscription(sub.gateway_subscription_id);
    } catch (e) {
      console.error("asaas delete", e);
      return { ok: false, error: "Não foi possível parar a cobrança no Asaas agora. Tente de novo em instantes." };
    }
  }
  const { data, error } = await db.rpc("schedule_subscription_cancel", {
    p_subscription_id: sub.id, p_reason: reason, p_actor_kind: actorKind, p_actor_id: actorId,
  });
  if (error) return { ok: false, error: error.hint || "Não foi possível cancelar." };
  await db.from("audit_log").insert({ actor_id: actorId, action: "CANCEL_SUBSCRIPTION", entity: "subscriptions", entity_id: sub.id, after: { reason, by: actorKind } });
  revalidatePath("/minha-conta/assinatura");
  revalidatePath("/admin/assinantes");
  return { ok: true, data: data as { status: string; cancel_at?: string } };
}

/** A cliente cancela a própria assinatura (sem multa). */
export async function cancelMySubscription(reason?: string): Promise<ActionResult<{ status: string; cancel_at?: string }>> {
  const profile = await getSessionProfile();
  if (!profile) return { ok: false, error: "Sua sessão expirou. Entre novamente." };
  const { data: sub } = await createAdminClient().from("subscriptions").select("id")
    .eq("client_id", profile.id).neq("status", "cancelled").maybeSingle();
  if (!sub) return { ok: false, error: "Você não tem assinatura ativa." };
  return cancel(sub.id, reason?.trim().slice(0, 300) || "Cancelada pela cliente", "client", profile.id);
}

/** A ADM cancela a assinatura de uma cliente. */
export async function cancelSubscriptionAdmin(subscriptionId: string, reason?: string) {
  const admin = await requireAdmin();
  return cancel(subscriptionId, reason?.trim().slice(0, 300) || "Cancelada pela ADM", "admin", admin.id);
}
