"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Trash2 } from "lucide-react";
import { addWorkingHours, deleteBlock, deleteWorkingHours, saveLocation } from "@/app/actions/admin";
import { Button, Checkbox, Field, Input, Select } from "@/components/ui/kit";
import { WEEKDAYS } from "@/lib/status";

type Loc = { id: string; name: string; neighborhood: string; city: string; address: string | null; maps_url: string | null; active: boolean };

export function LocationForm({ l }: { l: Loc }) {
  const [v, setV] = useState({ ...l, address: l.address ?? "", maps_url: l.maps_url ?? "" });
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const t = (k: keyof typeof v) => ({ value: String(v[k] ?? ""), onChange: (e: React.ChangeEvent<HTMLInputElement>) => setV({ ...v, [k]: e.target.value }) });
  return (
    <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); start(async () => { const r = await saveLocation(v); setMsg(r.ok ? "Salvo ✓" : r.error); }); }}>
      <h2 className="text-lg font-semibold">{l.neighborhood}</h2>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Nome" htmlFor={`n-${l.id}`}><Input id={`n-${l.id}`} {...t("name")} /></Field>
        <Field label="Bairro" htmlFor={`b-${l.id}`}><Input id={`b-${l.id}`} {...t("neighborhood")} /></Field>
        <Field label="Cidade" htmlFor={`c-${l.id}`}><Input id={`c-${l.id}`} {...t("city")} /></Field>
        <Field label="Endereço" htmlFor={`a-${l.id}`} hint="Enviado só após a confirmação"><Input id={`a-${l.id}`} {...t("address")} /></Field>
      </div>
      <Field label="Link do Google Maps" htmlFor={`m-${l.id}`}><Input id={`m-${l.id}`} {...t("maps_url")} /></Field>
      <Checkbox label="Unidade ativa" checked={v.active} onChange={(e) => setV({ ...v, active: e.target.checked })} />
      <div className="flex items-center gap-3"><Button size="sm" disabled={pending}>Salvar unidade</Button>{msg && <span className="text-sm">{msg}</span>}</div>
    </form>
  );
}

export function AddHours({ locations }: { locations: { id: string; neighborhood: string }[] }) {
  const router = useRouter();
  const [err, setErr] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <form className="mt-3 flex flex-wrap items-end gap-2" onSubmit={(e) => {
      e.preventDefault(); const fd = new FormData(e.currentTarget);
      start(async () => {
        const r = await addWorkingHours({ locationId: String(fd.get("loc")), weekday: Number(fd.get("wd")), start: String(fd.get("s")), end: String(fd.get("e")) });
        setErr(r.ok ? null : r.error); router.refresh();
      });
    }}>
      <Select name="wd" className="!min-h-10 w-36 text-sm" aria-label="Dia">{WEEKDAYS.map((d, i) => <option key={d} value={i}>{d}</option>)}</Select>
      <Input name="s" type="time" defaultValue="09:00" className="!min-h-10 w-28 text-sm" aria-label="Início" />
      <Input name="e" type="time" defaultValue="18:00" className="!min-h-10 w-28 text-sm" aria-label="Fim" />
      <Select name="loc" className="!min-h-10 w-40 text-sm" aria-label="Unidade">{locations.map((l) => <option key={l.id} value={l.id}>{l.neighborhood}</option>)}</Select>
      <Button size="sm" variant="secondary" disabled={pending}>Adicionar faixa</Button>
      {err && <p className="w-full text-sm text-red-700">{err}</p>}
    </form>
  );
}

export function DeleteButton({ id, kind }: { id: string; kind: "hours" | "block" }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <button disabled={pending} aria-label="Remover" className="rounded-full p-1 hover:bg-red-50"
      onClick={() => confirm("Remover?") && start(async () => { await (kind === "hours" ? deleteWorkingHours(id) : deleteBlock(id)); router.refresh(); })}>
      <Trash2 className="size-4 text-ink/50" />
    </button>
  );
}
