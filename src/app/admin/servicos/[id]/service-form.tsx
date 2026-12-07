"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Plus, Trash2 } from "lucide-react";
import { saveService, uploadPublicAsset } from "@/app/actions/admin";
import { Alert, Button, Card, Checkbox, Field, Input, Select, Textarea } from "@/components/ui/kit";

export interface ServiceFormValue {
  id: string; name: string; category_id: string | null; kind: "application" | "maintenance" | "removal" | "other";
  description: string | null; price_cents: number; duration_min: number; buffer_after_min: number | null;
  material_cost_cents: number; plan_eligible: boolean; active: boolean; sort_order: number; photo_path: string | null;
  service_locations: { location_id: string }[]; service_price_tiers: { max_days: number; price_cents: number }[];
}

const money = (c: number | null | undefined) => (c == null ? "" : (c / 100).toFixed(2).replace(".", ","));

export function ServiceForm({ value, categories, locations }: {
  value: ServiceFormValue | null; categories: { id: string; name: string }[]; locations: { id: string; name: string; neighborhood: string }[];
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [f, setF] = useState({
    name: value?.name ?? "", category_id: value?.category_id ?? categories[0]?.id ?? null, kind: value?.kind ?? "application",
    description: value?.description ?? "", price: money(value?.price_cents), duration_min: String(value?.duration_min ?? 120),
    buffer_after_min: value?.buffer_after_min != null ? String(value.buffer_after_min) : "", material_cost: money(value?.material_cost_cents),
    plan_eligible: value?.plan_eligible ?? false, active: value?.active ?? true, sort_order: String(value?.sort_order ?? 0),
    photo_path: value?.photo_path ?? "",
  });
  const [locs, setLocs] = useState<string[]>(value ? value.service_locations.map((l) => l.location_id) : locations.map((l) => l.id));
  const [tiers, setTiers] = useState((value?.service_price_tiers ?? []).sort((a, b) => a.max_days - b.max_days).map((t) => ({ max_days: String(t.max_days), price: money(t.price_cents) })));
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });

  async function upload(file: File) {
    const fd = new FormData(); fd.set("file", file); fd.set("folder", "services");
    const r = await uploadPublicAsset(fd);
    if (r.ok && r.data) setF((x) => ({ ...x, photo_path: r.data!.path })); else if (!r.ok) setMsg({ ok: false, text: r.error });
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    start(async () => {
      const r = await saveService({ ...f, id: value?.id, kind: f.kind as ServiceFormValue["kind"], duration_min: f.duration_min, sort_order: f.sort_order, locations: locs, tiers });
      setMsg({ ok: r.ok, text: r.ok ? r.message ?? "Salvo" : r.error });
      if (r.ok && !value) router.replace(`/admin/servicos/${r.data!.id}`);
    });
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <Card className="space-y-4">
        <Field label="Nome" htmlFor="name"><Input id="name" required value={f.name} onChange={set("name")} /></Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Categoria" htmlFor="cat">
            <Select id="cat" value={f.category_id ?? ""} onChange={set("category_id")}>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select>
          </Field>
          <Field label="Tipo" htmlFor="kind" hint="Manutenção usa a tabela de preço por dias desde a última aplicação">
            <Select id="kind" value={f.kind} onChange={set("kind")}>
              <option value="application">Aplicação</option><option value="maintenance">Manutenção</option>
              <option value="removal">Remoção</option><option value="other">Outro</option>
            </Select>
          </Field>
        </div>
        <Field label="Descrição" htmlFor="desc"><Textarea id="desc" rows={3} value={f.description} onChange={set("description")} /></Field>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Preço (R$)" htmlFor="price"><Input id="price" inputMode="decimal" required value={f.price} onChange={set("price")} placeholder="180,00" /></Field>
          <Field label="Duração (min)" htmlFor="dur"><Input id="dur" type="number" min={5} step={5} required value={f.duration_min} onChange={set("duration_min")} /></Field>
          <Field label="Intervalo após (min)" htmlFor="buf" hint="Vazio = padrão do estúdio"><Input id="buf" type="number" min={0} step={5} value={f.buffer_after_min} onChange={set("buffer_after_min")} /></Field>
          <Field label="Custo de material (R$)" htmlFor="mat"><Input id="mat" inputMode="decimal" value={f.material_cost} onChange={set("material_cost")} /></Field>
          <Field label="Ordem" htmlFor="ord"><Input id="ord" type="number" value={f.sort_order} onChange={set("sort_order")} /></Field>
        </div>
        <Checkbox label="Incluído nos planos do Clube" checked={f.plan_eligible} onChange={(e) => setF({ ...f, plan_eligible: e.target.checked })} />
        <Checkbox label="Ativo (aparece no site e no agendamento)" checked={f.active} onChange={(e) => setF({ ...f, active: e.target.checked })} />
      </Card>

      <Card className="space-y-2">
        <h2 className="font-semibold">Onde é realizado</h2>
        {locations.map((l) => (
          <Checkbox key={l.id} label={`${l.name} — ${l.neighborhood}`} checked={locs.includes(l.id)}
            onChange={(e) => setLocs(e.target.checked ? [...locs, l.id] : locs.filter((x) => x !== l.id))} />
        ))}
      </Card>

      {f.kind === "maintenance" && (
        <Card className="space-y-2">
          <h2 className="font-semibold">Preço por dias desde a última aplicação</h2>
          <p className="text-xs text-ink/60">Ex.: até 15 dias R$ 100; até 21 dias R$ 120. Acima da última faixa vale o preço base.</p>
          {tiers.map((t, i) => (
            <div key={i} className="flex items-center gap-2">
              <span className="text-sm">até</span>
              <Input className="!min-h-10 w-20" type="number" min={1} value={t.max_days} onChange={(e) => setTiers(tiers.map((x, j) => j === i ? { ...x, max_days: e.target.value } : x))} aria-label="Dias" />
              <span className="text-sm">dias: R$</span>
              <Input className="!min-h-10 w-28" inputMode="decimal" value={t.price} onChange={(e) => setTiers(tiers.map((x, j) => j === i ? { ...x, price: e.target.value } : x))} aria-label="Preço" />
              <button type="button" onClick={() => setTiers(tiers.filter((_, j) => j !== i))} aria-label="Remover faixa"><Trash2 className="size-4 text-ink/60" /></button>
            </div>
          ))}
          <Button type="button" size="sm" variant="secondary" onClick={() => setTiers([...tiers, { max_days: "", price: "" }])}><Plus className="size-4" /> Faixa</Button>
        </Card>
      )}

      <Card className="space-y-2">
        <h2 className="font-semibold">Foto</h2>
        {f.photo_path && <p className="text-xs text-ink/60">Atual: {f.photo_path}</p>}
        <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} />
      </Card>

      {msg && <Alert tone={msg.ok ? "success" : "error"}>{msg.text}</Alert>}
      <Button disabled={pending}>{pending ? "Salvando…" : "Salvar serviço"}</Button>
    </form>
  );
}
