import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { Badge, Card } from "@/components/ui/kit";
import { PAYMENT_METHODS } from "@/lib/status";
import { brl, fmtIsoDate, localIsoDate } from "@/lib/format";
import { FeeRow, GoalForm, NewTransaction, RecurringForm, RecurringToggle, TxActions } from "./forms";

export const metadata = { title: "Financeiro" };

const monthLabel = (m: string) => new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${m}-01T12:00:00Z`));
const shiftMonth = (m: string, d: number) => { const [y, mo] = m.split("-").map(Number); const t = new Date(Date.UTC(y, mo - 1 + d, 1)); return t.toISOString().slice(0, 7); };

export default async function FinanceiroPage({ searchParams }: { searchParams: Promise<{ mes?: string; tipo?: string }> }) {
  const sp = await searchParams;
  const month = /^\d{4}-\d{2}$/.test(sp.mes ?? "") ? sp.mes! : localIsoDate().slice(0, 7);
  const from = `${month}-01`, to = `${shiftMonth(month, 1)}-01`;
  const supabase = await createClient();
  const [{ data: txs }, { data: cats }, { data: payables }, { data: recurring }, { data: fees }, { data: goal }, { data: locations }] = await Promise.all([
    supabase.from("transactions").select("id, type, source, description, amount_cents, fee_cents, net_cents, payment_method, status, occurred_on, due_on, category_id, finance_categories(name), profiles!transactions_client_id_fkey(full_name)")
      .gte("occurred_on", from).lt("occurred_on", to).order("occurred_on", { ascending: false }),
    supabase.from("finance_categories").select("id, type, name").eq("active", true).order("name"),
    supabase.from("transactions").select("id, description, amount_cents, due_on, finance_categories(name)").eq("type", "expense").eq("status", "pending").order("due_on").limit(50),
    supabase.from("recurring_expenses").select("id, description, amount_cents, due_day, active, finance_categories(name)").order("due_day"),
    supabase.from("payment_method_fees").select("id, method, installments, fee_pct, fee_fixed_cents").order("method").order("installments"),
    supabase.from("revenue_goals").select("target_cents").eq("month", from).maybeSingle(),
    supabase.from("locations").select("id, neighborhood").order("sort_order"),
  ]);
  const all = txs ?? [];
  const paid = all.filter((t) => t.status === "paid");
  const income = paid.filter((t) => t.type === "income").reduce((s, t) => s + t.net_cents, 0);
  const gross = paid.filter((t) => t.type === "income").reduce((s, t) => s + t.amount_cents, 0);
  const expense = paid.filter((t) => t.type === "expense").reduce((s, t) => s + t.amount_cents, 0);
  const byCat = new Map<string, { name: string; type: string; total: number }>();
  for (const t of paid) {
    const name = (t.finance_categories as unknown as { name: string } | null)?.name ?? "—";
    const k = `${t.type}:${name}`;
    byCat.set(k, { name, type: t.type, total: (byCat.get(k)?.total ?? 0) + (t.type === "income" ? t.net_cents : t.amount_cents) });
  }
  const list = sp.tipo ? all.filter((t) => t.type === sp.tipo) : all;
  const pct = goal?.target_cents ? Math.min(100, Math.round((gross / goal.target_cents) * 100)) : 0;
  const today = localIsoDate();

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-semibold">Financeiro</h1>
        <div className="flex items-center gap-2 text-sm">
          <Link href={`?mes=${shiftMonth(month, -1)}`} className="rounded-full bg-white px-3 py-1.5">‹</Link>
          <span className="min-w-36 text-center font-medium capitalize">{monthLabel(month)}</span>
          <Link href={`?mes=${shiftMonth(month, 1)}`} className="rounded-full bg-white px-3 py-1.5">›</Link>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-4">
        <Card className="p-4"><p className="text-xs text-ink/60">Faturamento bruto</p><p className="font-display text-2xl font-semibold">{brl(gross)}</p></Card>
        <Card className="p-4"><p className="text-xs text-ink/60">Entradas líquidas (− taxas)</p><p className="font-display text-2xl font-semibold text-emerald-700">{brl(income)}</p></Card>
        <Card className="p-4"><p className="text-xs text-ink/60">Saídas pagas</p><p className="font-display text-2xl font-semibold text-red-700">{brl(expense)}</p></Card>
        <Card className="p-4"><p className="text-xs text-ink/60">Resultado</p><p className={`font-display text-2xl font-semibold ${income - expense >= 0 ? "" : "text-red-700"}`}>{brl(income - expense)}</p></Card>
      </div>

      <Card>
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm">Meta do mês: <strong>{goal ? brl(goal.target_cents) : "não definida"}</strong> {goal && `· ${pct}%`}</p>
          <GoalForm month={from} />
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-nude"><div className="h-full bg-brand" style={{ width: `${pct}%` }} /></div>
      </Card>

      <div className="grid gap-4 lg:grid-cols-[1fr_340px]">
        <Card className="p-0">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-nude-dark/50 px-4 py-3">
            <h2 className="text-xl font-semibold">Lançamentos</h2>
            <div className="flex gap-1 text-xs">
              {[["", "Todos"], ["income", "Entradas"], ["expense", "Saídas"]].map(([k, l]) => (
                <Link key={k} href={`?mes=${month}${k ? `&tipo=${k}` : ""}`} className={`rounded-full px-3 py-1 ${(sp.tipo ?? "") === k ? "bg-ink text-white" : "bg-nude/60"}`}>{l}</Link>
              ))}
            </div>
          </div>
          <ul className="divide-y divide-nude-dark/40 text-sm">
            {list.length === 0 && <li className="p-6 text-center text-ink/50">Nenhum lançamento neste mês.</li>}
            {list.map((t) => (
              <li key={t.id} className="flex items-center gap-3 px-4 py-2.5">
                <span className="w-12 shrink-0 text-xs text-ink/55">{fmtIsoDate(t.occurred_on).slice(0, 5)}</span>
                <div className="min-w-0 flex-1">
                  <p className="truncate">{t.description ?? (t.finance_categories as unknown as { name: string } | null)?.name}</p>
                  <p className="truncate text-xs text-ink/55">
                    {(t.finance_categories as unknown as { name: string } | null)?.name}
                    {t.payment_method && ` · ${PAYMENT_METHODS[t.payment_method] ?? t.payment_method}`}
                    {(t.profiles as unknown as { full_name: string } | null)?.full_name && ` · ${(t.profiles as unknown as { full_name: string }).full_name}`}
                    {t.fee_cents > 0 && ` · taxa ${brl(t.fee_cents)}`}
                  </p>
                </div>
                {t.status === "pending" && <Badge className="border-amber-200 bg-amber-50 text-amber-900">a pagar {t.due_on && fmtIsoDate(t.due_on).slice(0, 5)}</Badge>}
                <span className={`w-24 text-right font-medium ${t.type === "income" ? "text-emerald-700" : "text-red-700"}`}>{t.type === "income" ? "+" : "−"}{brl(t.amount_cents)}</span>
                <TxActions id={t.id} pending={t.status === "pending"} deletable={t.source === "manual" || t.source === "recurring_expense"} />
              </li>
            ))}
          </ul>
        </Card>

        <div className="space-y-4">
          <Card><h2 className="mb-3 text-lg font-semibold">Novo lançamento</h2><NewTransaction categories={cats ?? []} locations={locations ?? []} today={today} /></Card>
          <Card>
            <h2 className="mb-2 text-lg font-semibold">Por categoria</h2>
            <ul className="space-y-1 text-sm">
              {[...byCat.values()].sort((a, b) => b.total - a.total).map((c) => (
                <li key={`${c.type}${c.name}`} className="flex justify-between"><span>{c.name}</span><span className={c.type === "income" ? "text-emerald-700" : "text-red-700"}>{brl(c.total)}</span></li>
              ))}
            </ul>
          </Card>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <h2 className="mb-2 text-xl font-semibold">Contas a pagar</h2>
          <ul className="divide-y divide-nude-dark/40 text-sm">
            {(payables ?? []).length === 0 && <li className="py-3 text-ink/50">Nada pendente. 🎉</li>}
            {(payables ?? []).map((p) => (
              <li key={p.id} className="flex items-center gap-2 py-2">
                <span className={`w-14 text-xs ${p.due_on && p.due_on < today ? "font-semibold text-red-700" : "text-ink/55"}`}>{p.due_on ? fmtIsoDate(p.due_on).slice(0, 5) : "—"}</span>
                <span className="flex-1">{p.description ?? (p.finance_categories as unknown as { name: string } | null)?.name}</span>
                <span>{brl(p.amount_cents)}</span>
                <TxActions id={p.id} pending deletable={false} />
              </li>
            ))}
          </ul>
        </Card>
        <Card>
          <h2 className="mb-2 text-xl font-semibold">Despesas fixas</h2>
          <p className="mb-2 text-xs text-ink/60">Lançadas automaticamente todo mês em “Contas a pagar”, no dia do vencimento.</p>
          <ul className="mb-3 divide-y divide-nude-dark/40 text-sm">
            {(recurring ?? []).map((r) => (
              <li key={r.id} className={`flex items-center gap-2 py-2 ${r.active ? "" : "opacity-50"}`}>
                <span className="w-12 text-xs text-ink/55">dia {r.due_day}</span>
                <span className="flex-1">{r.description}</span><span>{brl(r.amount_cents)}</span>
                <RecurringToggle id={r.id} active={r.active} />
              </li>
            ))}
          </ul>
          <RecurringForm categories={(cats ?? []).filter((c) => c.type === "expense")} />
        </Card>
      </div>

      <Card>
        <h2 className="mb-2 text-xl font-semibold">Taxas por forma de pagamento</h2>
        <p className="mb-3 text-xs text-ink/60">Usadas para calcular o valor líquido de cada atendimento.</p>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {(fees ?? []).map((f) => (
            <FeeRow key={f.id} id={f.id} label={`${PAYMENT_METHODS[f.method] ?? f.method}${f.installments > 1 ? ` ${f.installments}x` : ""}`} pct={String(f.fee_pct)} fixed={(f.fee_fixed_cents / 100).toFixed(2).replace(".", ",")} />
          ))}
        </div>
      </Card>
    </div>
  );
}
