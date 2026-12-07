import { Crown } from "lucide-react";
import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getSettings } from "@/lib/data";
import { Badge, ButtonLink, Card, Empty, buttonClass } from "@/components/ui/kit";
import { PAYMENT_METHODS, SUBSCRIPTION_STATUS } from "@/lib/status";
import { brl, fmtDate, fmtIsoDate } from "@/lib/format";
import { waLink } from "@/lib/whatsapp";

const CHARGE_STATUS: Record<string, string> = { pending: "A vencer", paid: "Paga", overdue: "Vencida", failed: "Falhou", refunded: "Estornada", cancelled: "Cancelada" };

export default async function AssinaturaPage() {
  const profile = await requireProfile();
  const supabase = await createClient();
  const s = await getSettings();
  const { data: sub } = await supabase.from("subscriptions")
    .select("*, plans(name, sessions_per_cycle, extras_per_cycle, min_commitment_months)")
    .eq("client_id", profile.id).order("created_at", { ascending: false }).limit(1).maybeSingle();

  if (!sub) {
    return (
      <Empty>
        Você ainda não faz parte do Clube de Assinatura.
        <div className="mt-4"><ButtonLink href="/clube" variant="gold"><Crown className="size-4" /> Conhecer os planos</ButtonLink></div>
      </Empty>
    );
  }
  const plan = sub.plans as unknown as { name: string; sessions_per_cycle: number; extras_per_cycle: number; min_commitment_months: number };
  const [{ data: credits }, { data: charges }, { data: cycle }] = await Promise.all([
    supabase.from("session_credits").select("type, status, expires_at").eq("subscription_id", sub.id).gt("expires_at", new Date().toISOString()),
    supabase.from("charges").select("id, due_date, amount_cents, status, payment_method, paid_at, invoice_url").eq("subscription_id", sub.id).order("due_date", { ascending: false }).limit(12),
    supabase.from("subscription_cycles").select("period_start, period_end").eq("subscription_id", sub.id).is("closed_at", null).order("period_start", { ascending: false }).limit(1).maybeSingle(),
  ]);
  const st = SUBSCRIPTION_STATUS[sub.status];
  const count = (type: string, status: string[]) => (credits ?? []).filter((c) => c.type === type && status.includes(c.status)).length;
  const overdue = (charges ?? []).find((c) => c.status === "overdue" || c.status === "failed");

  return (
    <div className="space-y-4">
      <Card className="border-gold/60 bg-gradient-to-br from-[#fbf3e4] to-white">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="flex items-center gap-2 text-2xl font-semibold"><Crown className="size-6 text-gold" /> {plan.name}</p>
          <Badge className={st.className}>{st.label}</Badge>
        </div>
        {cycle && <p className="mt-1 text-sm text-ink/60">Ciclo atual: {fmtIsoDate(cycle.period_start)} a {fmtIsoDate(cycle.period_end)}</p>}
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
          <div className="rounded-xl bg-white p-3"><p className="text-xs text-ink/60">Manutenções disponíveis</p>
            <p className="font-display text-3xl font-semibold">{count("maintenance", ["available"])}<span className="text-base text-ink/50"> / {plan.sessions_per_cycle}</span></p></div>
          <div className="rounded-xl bg-white p-3"><p className="text-xs text-ink/60">Usadas/agendadas</p>
            <p className="font-display text-3xl font-semibold">{count("maintenance", ["used", "reserved"]) + count("extra", ["used", "reserved"])}</p></div>
          {plan.extras_per_cycle > 0 && (
            <div className="rounded-xl bg-white p-3"><p className="text-xs text-ink/60">Extras disponíveis</p>
              <p className="font-display text-3xl font-semibold">{count("extra", ["available"])}<span className="text-base text-ink/50"> / {plan.extras_per_cycle}</span></p></div>
          )}
        </div>
        <p className="mt-4 text-sm">
          Próxima cobrança: <strong>{fmtIsoDate(sub.next_billing_date)}</strong>
          {sub.payment_method && <> · {PAYMENT_METHODS[sub.payment_method]}</>}
          {sub.commitment_ends_at && <> · Fidelidade até {fmtIsoDate(sub.commitment_ends_at)}</>}
        </p>
      </Card>

      {overdue && (
        <Card className="border-red-200 bg-red-50">
          <p className="font-semibold text-red-900">Mensalidade de {brl(overdue.amount_cents)} em aberto</p>
          <p className="text-sm text-red-900/80">Suas sessões ficam bloqueadas até a regularização.</p>
          <a href={overdue.invoice_url ?? waLink(s.whatsapp, "Oi! Quero regularizar a mensalidade do meu plano.")} target="_blank" rel="noopener"
             className={buttonClass("primary", "md", "mt-3")}>Regularizar pagamento</a>
        </Card>
      )}

      <Card>
        <h3 className="mb-3 text-xl font-semibold">Pagamentos</h3>
        <ul className="divide-y divide-nude-dark/60 text-sm">
          {(charges ?? []).map((c) => (
            <li key={c.id} className="flex items-center justify-between gap-2 py-2.5">
              <span>{fmtIsoDate(c.due_date)}<span className="ml-2 text-ink/50">{c.paid_at ? `pago em ${fmtDate(c.paid_at)}` : ""}</span></span>
              <span className="flex items-center gap-3">
                {brl(c.amount_cents)}
                <span className="w-20 text-right text-xs text-ink/60">{CHARGE_STATUS[c.status]}</span>
                {c.invoice_url && <a href={c.invoice_url} target="_blank" rel="noopener" className="text-xs font-medium text-brand">Recibo</a>}
              </span>
            </li>
          ))}
        </ul>
      </Card>

      {/* Fase 2: troca de forma de pagamento, upgrade/downgrade, pausa e cancelamento self-service */}
      <Card className="text-sm">
        <p className="font-semibold">Alterar plano, forma de pagamento, pausar ou cancelar</p>
        <p className="mt-1 text-ink/70">Fale com a gente pelo WhatsApp e resolvemos na hora.</p>
        <a href={waLink(s.whatsapp, `Oi! Quero falar sobre minha assinatura (${plan.name}).`)} target="_blank" rel="noopener"
           className={buttonClass("secondary", "md", "mt-3")}>Falar no WhatsApp</a>
      </Card>
    </div>
  );
}
