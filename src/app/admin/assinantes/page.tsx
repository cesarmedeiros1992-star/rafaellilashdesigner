import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { Alert, Badge, Card } from "@/components/ui/kit";
import { SUBSCRIPTION_STATUS } from "@/lib/status";
import { brl, fmtIsoDate } from "@/lib/format";
import { RegisterPayment } from "./register-payment";

export const metadata = { title: "Assinantes" };

export default async function AssinantesPage({ searchParams }: { searchParams: Promise<{ status?: string; plano?: string }> }) {
  const sp = await searchParams;
  const supabase = await createClient();
  let q = supabase.from("subscriptions")
    .select("id, status, next_billing_date, started_at, client_id, plan_id, profiles(full_name), plans(name, max_subscribers, sessions_per_cycle)")
    .order("status");
  if (sp.status) q = q.eq("status", sp.status);
  if (sp.plano) q = q.eq("plan_id", sp.plano);
  const [{ data: subs }, { data: plans }, { data: credits }, { data: openCharges }] = await Promise.all([
    q,
    supabase.from("plans").select("id, name, max_subscribers").order("sort_order"),
    supabase.from("session_credits").select("subscription_id, status").gt("expires_at", new Date().toISOString()),
    supabase.from("charges").select("id, subscription_id, amount_cents, due_date, status").in("status", ["pending", "overdue", "failed"]).order("due_date"),
  ]);
  const all = subs ?? [];
  const live = (plans ?? []).map((p) => ({ ...p, count: all.filter((s) => s.plan_id === p.id && s.status !== "cancelled").length }));
  const creditsOf = (id: string, st: string) => (credits ?? []).filter((c) => c.subscription_id === id && c.status === st).length;
  const chargeOf = (id: string) => (openCharges ?? []).find((c) => c.subscription_id === id);

  return (
    <div className="space-y-4">
      <h1 className="text-3xl font-semibold">Assinantes</h1>
      <Alert tone="info">
        <strong>Fase 1:</strong> as assinaturas são acompanhadas aqui e os pagamentos podem ser registrados manualmente (Pix/dinheiro). A cobrança recorrente
        automática (Pix Automático, cartão e boleto via Asaas) entra na Fase 2, com contratação online e gestão completa.
      </Alert>
      <div className="grid gap-3 sm:grid-cols-3">
        {live.map((p) => (
          <Card key={p.id} className="p-4">
            <p className="font-semibold">{p.name}</p>
            <p className="text-sm text-ink/60">{p.count} assinante(s){p.max_subscribers ? ` · ${Math.max(p.max_subscribers - p.count, 0)} vaga(s) de ${p.max_subscribers}` : ""}</p>
          </Card>
        ))}
      </div>
      <div className="flex flex-wrap gap-1.5 text-xs">
        <Link href="/admin/assinantes" className={`rounded-full px-3 py-1 ${!sp.status ? "bg-ink text-white" : "bg-white"}`}>Todas</Link>
        {Object.entries(SUBSCRIPTION_STATUS).map(([k, v]) => <Link key={k} href={`/admin/assinantes?status=${k}`} className={`rounded-full px-3 py-1 ${sp.status === k ? "bg-ink text-white" : "bg-white"}`}>{v.label}</Link>)}
      </div>
      <Card className="divide-y divide-nude-dark/50 p-0">
        {all.map((s) => {
          const plan = s.plans as unknown as { name: string; sessions_per_cycle: number };
          const ch = chargeOf(s.id);
          const available = creditsOf(s.id, "available");
          return (
            <div key={s.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
              <div className="min-w-0 flex-1">
                <Link href={`/admin/clientes/${s.client_id}`} className="font-medium hover:text-brand">{(s.profiles as unknown as { full_name: string }).full_name}</Link>
                <p className="text-xs text-ink/60">{plan.name} · desde {fmtIsoDate(s.started_at?.slice(0, 10))} · próxima cobrança {fmtIsoDate(s.next_billing_date)}</p>
                {s.status === "active" && available === plan.sessions_per_cycle && <p className="text-xs text-amber-700">Não usou sessões neste ciclo — risco de cancelamento</p>}
              </div>
              <p className="text-sm">{available} disp. · {creditsOf(s.id, "reserved")} agend. · {creditsOf(s.id, "used")} usadas</p>
              <Badge className={SUBSCRIPTION_STATUS[s.status].className}>{SUBSCRIPTION_STATUS[s.status].label}</Badge>
              {ch && <RegisterPayment chargeId={ch.id} label={`${brl(ch.amount_cents)} · venc. ${fmtIsoDate(ch.due_date)}`} overdue={ch.status !== "pending"} />}
            </div>
          );
        })}
      </Card>
    </div>
  );
}
