import Link from "next/link";
import { Cake, Crown, MessageCircle, TriangleAlert } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { Card, Empty, SubscriberBadge, Badge } from "@/components/ui/kit";
import { PendingCard, type PendingItem } from "@/components/admin/pending-card";
import { APPOINTMENT_STATUS } from "@/lib/status";
import { brl, fmtDate, fmtIsoDate, fmtTime, firstName, localIsoDate, localToUtcIso, addDaysIso } from "@/lib/format";
import { waLink } from "@/lib/whatsapp";

type Dash = {
  pending_count: number; today_count: number; week_count: number; month_income_cents: number; month_recurring_cents: number;
  month_expense_cents: number; cash_balance_cents: number; payables_due_cents: number; month_goal_cents: number | null;
  active_subscribers: number; mrr_cents: number; delinquent_subscribers: number; charges_next_7_days: number;
  cancellations_month: number; messages_waiting: number;
  birthdays_week: { id: string; name: string; whatsapp: string; birth_date: string }[];
  maintenance_due: { id: string; name: string; whatsapp: string; last_visit: string }[];
};

export default async function AdminDashboard() {
  const supabase = await createClient();
  const today = localIsoDate();
  const [{ data: d }, { data: pendingRows }, { data: todayRows }, { data: subs }] = await Promise.all([
    supabase.rpc("admin_dashboard"),
    supabase.from("appointments")
      .select("id, starts_at, deposit_cents, deposit_status, price_cents, discount_cents, client_notes, subscription_id, services(name), locations(neighborhood), profiles!appointments_client_id_fkey(id, full_name, whatsapp, no_show_count, tags)")
      .eq("status", "pending").gt("starts_at", new Date().toISOString()).order("starts_at").limit(20),
    supabase.from("appointments")
      .select("id, starts_at, status, subscription_id, client_id, services(name), locations(neighborhood), profiles!appointments_client_id_fkey(full_name)")
      .gte("starts_at", localToUtcIso(today, "00:00")).lt("starts_at", localToUtcIso(addDaysIso(today, 1), "00:00"))
      .in("status", ["pending", "confirmed", "done", "no_show"]).order("starts_at"),
    supabase.from("subscriptions").select("client_id").eq("status", "active"),
  ]);
  const dash = d as Dash;
  const subscriberIds = new Set((subs ?? []).map((s) => s.client_id));
  const pendingList: PendingItem[] = (pendingRows ?? []).map((r) => {
    const p = r.profiles as unknown as PendingItem["client"];
    return { ...r, client: p, service: (r.services as unknown as { name: string }).name,
             location: (r.locations as unknown as { neighborhood: string }).neighborhood, isSubscriber: subscriberIds.has(p.id) };
  });
  const goal = dash.month_goal_cents ?? 0;
  const pct = goal ? Math.min(100, Math.round((dash.month_income_cents / goal) * 100)) : 0;
  const recurringPct = goal ? Math.min(100, Math.round((dash.month_recurring_cents / goal) * 100)) : 0;

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-semibold">Olá, Rafaelli ✨</h1>

      {/* Pendentes: destaque */}
      <section>
        <h2 className="mb-3 flex items-center gap-2 text-xl font-semibold">
          Aguardando aprovação {dash.pending_count > 0 && <span className="rounded-full bg-amber-500 px-2.5 text-sm text-white">{dash.pending_count}</span>}
        </h2>
        {pendingList.length === 0 ? <Empty>Nenhum pedido pendente 🎉</Empty> : (
          <div className="grid gap-3 md:grid-cols-2">{pendingList.map((a) => <PendingCard key={a.id} a={a} />)}</div>
        )}
      </section>

      {/* Indicadores */}
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="Atendimentos hoje" value={String(dash.today_count)} sub={`${dash.week_count} nos próximos 7 dias`} />
        <Kpi label="Faturamento do mês" value={brl(dash.month_income_cents)} sub={`Despesas ${brl(dash.month_expense_cents)}`} />
        <Kpi label="Saldo do caixa" value={brl(dash.cash_balance_cents)} sub={dash.payables_due_cents ? `${brl(dash.payables_due_cents)} a pagar em 7 dias` : "Sem contas a vencer"} />
        <Link href="/admin/mensagens"><Kpi label="Mensagens para enviar" value={String(dash.messages_waiting)} sub="Toque para enviar pelo WhatsApp" icon={<MessageCircle className="size-4 text-brand" />} /></Link>
      </section>

      {goal > 0 && (
        <Card>
          <div className="mb-2 flex justify-between text-sm"><span className="font-semibold">Meta do mês</span><span>{brl(dash.month_income_cents)} de {brl(goal)} ({pct}%)</span></div>
          <div className="relative h-3 overflow-hidden rounded-full bg-nude" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
            <div className="absolute inset-y-0 left-0 bg-brand" style={{ width: `${pct}%` }} />
            <div className="absolute inset-y-0 left-0 bg-gold" style={{ width: `${recurringPct}%` }} />
          </div>
          <p className="mt-2 flex gap-4 text-xs text-ink/60">
            <span><span className="mr-1 inline-block size-2 rounded-full bg-gold" />Recorrente {brl(dash.month_recurring_cents)}</span>
            <span><span className="mr-1 inline-block size-2 rounded-full bg-brand" />Avulsa {brl(dash.month_income_cents - dash.month_recurring_cents)}</span>
          </p>
        </Card>
      )}

      {/* Clube */}
      <section>
        <h2 className="mb-3 flex items-center gap-2 text-xl font-semibold"><Crown className="size-5 text-gold" /> Clube de Assinatura</h2>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
          <Kpi label="Assinantes ativas" value={String(dash.active_subscribers)} />
          <Kpi label="MRR" value={brl(dash.mrr_cents)} sub="receita recorrente/mês" />
          <Kpi label="Cobranças em 7 dias" value={String(dash.charges_next_7_days)} />
          <Kpi label="Inadimplentes" value={String(dash.delinquent_subscribers)} alert={dash.delinquent_subscribers > 0} />
          <Kpi label="Cancelamentos no mês" value={String(dash.cancellations_month)} />
        </div>
      </section>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-1">
          <h2 className="mb-3 text-xl font-semibold">Agenda de hoje</h2>
          {(todayRows ?? []).length === 0 ? <p className="text-sm text-ink/60">Sem atendimentos hoje.</p> : (
            <ul className="space-y-2">
              {todayRows!.map((a) => {
                const st = APPOINTMENT_STATUS[a.status];
                return (
                  <li key={a.id}>
                    <Link href={`/admin/agenda?data=${today}&id=${a.id}`} className="flex items-center gap-3 rounded-xl p-2 hover:bg-nude">
                      <span className="w-12 font-semibold">{fmtTime(a.starts_at)}</span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-1 truncate text-sm font-medium">{(a.profiles as unknown as { full_name: string }).full_name}
                          {subscriberIds.has(a.client_id) && <SubscriberBadge compact />}</span>
                        <span className="block truncate text-xs text-ink/60">{(a.services as unknown as { name: string }).name} · {(a.locations as unknown as { neighborhood: string }).neighborhood}</span>
                      </span>
                      <Badge className={st.className}>{st.label}</Badge>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
          <Link href="/admin/agenda" className="mt-3 inline-block text-sm font-medium text-brand">Abrir agenda da semana →</Link>
        </Card>
        <Card>
          <h2 className="mb-3 flex items-center gap-2 text-xl font-semibold"><Cake className="size-5 text-brand" /> Aniversariantes da semana</h2>
          {dash.birthdays_week.length === 0 ? <p className="text-sm text-ink/60">Nenhuma nesta semana.</p> : (
            <ul className="space-y-1">
              {dash.birthdays_week.map((b) => (
                <li key={b.id} className="flex items-center justify-between gap-2 text-sm">
                  <Link href={`/admin/clientes/${b.id}`} className="truncate hover:text-brand">{b.name} <span className="text-ink/50">· {fmtIsoDate(b.birth_date).slice(0, 5)}</span></Link>
                  <a className="shrink-0 font-medium text-[#128C7E]" target="_blank" rel="noopener"
                     href={waLink(b.whatsapp, `Feliz aniversário, ${firstName(b.name)}! 🎂✨ Preparei um mimo especial para você neste mês 💕`)}>Parabenizar</a>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card>
          <h2 className="mb-3 flex items-center gap-2 text-xl font-semibold"><TriangleAlert className="size-5 text-amber-600" /> Manutenção vencendo</h2>
          {dash.maintenance_due.length === 0 ? <p className="text-sm text-ink/60">Ninguém com manutenção atrasada.</p> : (
            <ul className="space-y-1">
              {dash.maintenance_due.map((m) => (
                <li key={m.id} className="flex items-center justify-between gap-2 text-sm">
                  <Link href={`/admin/clientes/${m.id}`} className="truncate hover:text-brand">{m.name} <span className="text-ink/50">· {fmtDate(m.last_visit)}</span></Link>
                  <a className="shrink-0 font-medium text-[#128C7E]" target="_blank" rel="noopener"
                     href={waLink(m.whatsapp, `Oi, ${firstName(m.name)}! Já está na hora da sua manutenção 💕 Quer que eu reserve um horário?`)}>Chamar</a>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}

function Kpi({ label, value, sub, alert, icon }: { label: string; value: string; sub?: string; alert?: boolean; icon?: React.ReactNode }) {
  return (
    <div className={`h-full rounded-2xl border bg-white p-4 ${alert ? "border-red-200" : "border-nude-dark/70"}`}>
      <p className="flex items-center gap-1 text-xs font-medium text-ink/60">{icon}{label}</p>
      <p className={`mt-1 font-display text-2xl font-semibold sm:text-3xl ${alert ? "text-red-700" : ""}`}>{value}</p>
      {sub && <p className="mt-0.5 text-xs text-ink/55">{sub}</p>}
    </div>
  );
}
