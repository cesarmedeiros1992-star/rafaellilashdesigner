"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Check, Trash2 } from "lucide-react";
import { createTransaction, deleteTransaction, markTransactionPaid, saveFee, saveGoal, saveRecurringExpense, toggleRecurringExpense } from "@/app/actions/admin";
import { Alert, Button, Field, Input, Select } from "@/components/ui/kit";
import { PAYMENT_METHODS } from "@/lib/status";

type Cat = { id: string; type: string; name: string };

export function NewTransaction({ categories, locations, today }: { categories: Cat[]; locations: { id: string; neighborhood: string }[]; today: string }) {
  const [type, setType] = useState<"income" | "expense">("expense");
  const cats = categories.filter((c) => c.type === type);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  return (
    <form className="space-y-3" onSubmit={(e) => {
      e.preventDefault();
      const form = e.currentTarget; const fd = new FormData(form);
      start(async () => {
        const r = await createTransaction({
          type, category_id: String(fd.get("category_id")), description: String(fd.get("description") ?? ""), amount: String(fd.get("amount")),
          payment_method: String(fd.get("payment_method") ?? ""), occurred_on: String(fd.get("occurred_on")),
          status: fd.get("status") === "pending" ? "pending" : "paid", due_on: String(fd.get("occurred_on")), location_id: String(fd.get("location_id") ?? ""),
        });
        setMsg({ ok: r.ok, text: r.ok ? r.message ?? "Salvo" : r.error });
        if (r.ok) form.reset();
      });
    }}>
      <div className="grid grid-cols-2 gap-1 rounded-full bg-nude/60 p-1 text-sm">
        {(["expense", "income"] as const).map((t) => (
          <button type="button" key={t} onClick={() => setType(t)} className={`rounded-full py-2 ${type === t ? "bg-white font-semibold shadow-sm" : ""}`}>{t === "income" ? "Entrada" : "Saída"}</button>
        ))}
      </div>
      <Field label="Valor (R$)" htmlFor="tx-amount"><Input id="tx-amount" name="amount" inputMode="decimal" required placeholder="0,00" /></Field>
      <Field label="Categoria" htmlFor="tx-cat"><Select id="tx-cat" name="category_id" key={type}>{cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select></Field>
      <Field label="Descrição" htmlFor="tx-desc"><Input id="tx-desc" name="description" /></Field>
      <div className="grid grid-cols-2 gap-2">
        <Field label="Data / vencimento" htmlFor="tx-date"><Input id="tx-date" name="occurred_on" type="date" defaultValue={today} required /></Field>
        <Field label="Situação" htmlFor="tx-st"><Select id="tx-st" name="status"><option value="paid">Pago</option><option value="pending">A pagar</option></Select></Field>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Field label="Forma" htmlFor="tx-pm"><Select id="tx-pm" name="payment_method"><option value="">—</option>{Object.entries(PAYMENT_METHODS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></Field>
        <Field label="Unidade" htmlFor="tx-loc"><Select id="tx-loc" name="location_id"><option value="">Geral</option>{locations.map((l) => <option key={l.id} value={l.id}>{l.neighborhood}</option>)}</Select></Field>
      </div>
      {msg && <Alert tone={msg.ok ? "success" : "error"}>{msg.text}</Alert>}
      <Button className="w-full" disabled={pending}>Lançar</Button>
    </form>
  );
}

export function TxActions({ id, pending, deletable }: { id: string; pending: boolean; deletable: boolean }) {
  const router = useRouter();
  const [busy, start] = useTransition();
  return (
    <span className="flex shrink-0 gap-1">
      {pending && <button disabled={busy} title="Marcar como pago" aria-label="Marcar como pago" className="rounded-full p-1.5 hover:bg-emerald-50"
        onClick={() => start(async () => { await markTransactionPaid(id); router.refresh(); })}><Check className="size-4 text-emerald-700" /></button>}
      {deletable && <button disabled={busy} title="Excluir" aria-label="Excluir lançamento" className="rounded-full p-1.5 hover:bg-red-50"
        onClick={() => confirm("Excluir este lançamento?") && start(async () => { const r = await deleteTransaction(id); if (!r.ok) alert(r.error); router.refresh(); })}><Trash2 className="size-4 text-ink/50" /></button>}
    </span>
  );
}

export function GoalForm({ month }: { month: string }) {
  const [v, setV] = useState("");
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <form className="flex gap-1" onSubmit={(e) => { e.preventDefault(); start(async () => { const r = await saveGoal(month, v); if (!r.ok) alert(r.error); setV(""); router.refresh(); }); }}>
      <Input className="!min-h-9 w-32 text-sm" inputMode="decimal" placeholder="Nova meta R$" value={v} onChange={(e) => setV(e.target.value)} aria-label="Meta do mês" />
      <Button size="sm" variant="secondary" disabled={pending || !v}>Salvar</Button>
    </form>
  );
}

export function RecurringForm({ categories }: { categories: Cat[] }) {
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <form className="grid grid-cols-2 gap-2 sm:grid-cols-4" onSubmit={(e) => {
      e.preventDefault(); const form = e.currentTarget; const fd = new FormData(form);
      start(async () => {
        const r = await saveRecurringExpense({ description: String(fd.get("d")), category_id: String(fd.get("c")), amount: String(fd.get("a")), due_day: Number(fd.get("day")) });
        setMsg(r.ok ? r.message ?? "Salvo" : r.error); if (r.ok) form.reset();
      });
    }}>
      <Input name="d" required placeholder="Descrição (ex.: aluguel)" className="col-span-2 !min-h-10 text-sm" />
      <Input name="a" required inputMode="decimal" placeholder="R$" className="!min-h-10 text-sm" />
      <Input name="day" required type="number" min={1} max={28} placeholder="Dia" className="!min-h-10 text-sm" />
      <Select name="c" className="col-span-2 !min-h-10 text-sm">{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select>
      <Button size="sm" variant="secondary" disabled={pending} className="col-span-2">Adicionar despesa fixa</Button>
      {msg && <p className="col-span-full text-xs text-ink/70">{msg}</p>}
    </form>
  );
}

export function RecurringToggle({ id, active }: { id: string; active: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return <button disabled={pending} className="text-xs underline" onClick={() => start(async () => { await toggleRecurringExpense(id, !active); router.refresh(); })}>{active ? "pausar" : "reativar"}</button>;
}

export function FeeRow({ id, label, pct, fixed }: { id: string; label: string; pct: string; fixed: string }) {
  const [p, setP] = useState(pct);
  const [f, setF] = useState(fixed);
  const [saved, setSaved] = useState(false);
  const [pending, start] = useTransition();
  return (
    <form className="flex items-center gap-1.5 rounded-xl bg-nude/40 p-2 text-sm" onSubmit={(e) => { e.preventDefault(); start(async () => { const r = await saveFee(id, p, f); setSaved(r.ok); }); }}>
      <span className="flex-1">{label}</span>
      <Input className="!min-h-9 w-16 px-2 text-sm" value={p} onChange={(e) => { setP(e.target.value); setSaved(false); }} aria-label={`Taxa % ${label}`} /><span>%</span>
      <span>+R$</span><Input className="!min-h-9 w-16 px-2 text-sm" value={f} onChange={(e) => { setF(e.target.value); setSaved(false); }} aria-label={`Taxa fixa ${label}`} />
      <button disabled={pending} className="rounded-full p-1" aria-label="Salvar taxa">{saved ? <Check className="size-4 text-emerald-700" /> : "💾"}</button>
    </form>
  );
}
