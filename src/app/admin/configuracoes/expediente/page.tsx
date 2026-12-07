import { createClient } from "@/lib/supabase/server";
import { Card } from "@/components/ui/kit";
import { WEEKDAYS } from "@/lib/status";
import { fmtDateTime } from "@/lib/format";
import { AddHours, DeleteButton, LocationForm } from "./forms";

export const metadata = { title: "Expediente" };

export default async function ExpedientePage() {
  const supabase = await createClient();
  const [{ data: locations }, { data: hours }, { data: blocks }] = await Promise.all([
    supabase.from("locations").select("*").order("sort_order"),
    supabase.from("working_hours").select("id, location_id, weekday, start_time, end_time").order("weekday").order("start_time"),
    supabase.from("schedule_blocks").select("id, starts_at, ends_at, reason, locations(neighborhood)").gte("ends_at", new Date().toISOString()).order("starts_at"),
  ]);
  const locName = (id: string) => locations?.find((l) => l.id === id)?.neighborhood ?? "—";
  return (
    <div className="space-y-4">
      <h1 className="text-3xl font-semibold">Unidades, horários e bloqueios</h1>

      <div className="grid gap-4 lg:grid-cols-2">
        {(locations ?? []).map((l) => <Card key={l.id}><LocationForm l={l} /></Card>)}
      </div>

      <Card>
        <h2 className="mb-1 text-xl font-semibold">Horário de atendimento</h2>
        <p className="mb-3 text-xs text-ink/60">Em cada dia você atende em uma unidade (ou nas duas, em horários diferentes). O site só oferece horários dentro destas faixas.</p>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {WEEKDAYS.map((d, wd) => {
            const list = (hours ?? []).filter((h) => h.weekday === wd);
            return (
              <div key={d} className="rounded-xl bg-nude/40 p-3 text-sm">
                <p className="mb-1 font-semibold">{d}</p>
                {list.length === 0 && <p className="text-xs text-ink/50">Fechado</p>}
                {list.map((h) => (
                  <p key={h.id} className="flex items-center justify-between">
                    <span>{h.start_time.slice(0, 5)}–{h.end_time.slice(0, 5)} · {locName(h.location_id)}</span>
                    <DeleteButton id={h.id} kind="hours" />
                  </p>
                ))}
              </div>
            );
          })}
        </div>
        <AddHours locations={(locations ?? []).filter((l) => l.active).map((l) => ({ id: l.id, neighborhood: l.neighborhood }))} />
      </Card>

      <Card>
        <h2 className="mb-1 text-xl font-semibold">Bloqueios futuros</h2>
        <p className="mb-3 text-xs text-ink/60">Férias, cursos, feriados. Crie novos bloqueios pela Agenda (botão “Bloquear”).</p>
        <ul className="divide-y divide-nude-dark/40 text-sm">
          {(blocks ?? []).length === 0 && <li className="py-2 text-ink/50">Nenhum bloqueio.</li>}
          {(blocks ?? []).map((b) => (
            <li key={b.id} className="flex items-center gap-2 py-2">
              <span className="flex-1">{fmtDateTime(b.starts_at)} → {fmtDateTime(b.ends_at)} · {(b.locations as unknown as { neighborhood: string } | null)?.neighborhood ?? "todas as unidades"}{b.reason && ` · ${b.reason}`}</span>
              <DeleteButton id={b.id} kind="block" />
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
