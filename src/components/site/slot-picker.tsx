"use client";
import clsx from "clsx";
import { useEffect, useState, useTransition } from "react";
import { Loader2 } from "lucide-react";
import { fetchAvailableDays, fetchSlots } from "@/app/actions/booking";
import { addDaysIso, fmtTime, localIsoDate, weekdayOfIso } from "@/lib/format";

const WD = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];
const MONTHS = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

/**
 * Escolha de data (chips com os próximos dias) e horário (só horários livres).
 * O banco calcula tudo; aqui só exibimos.
 */
export function SlotPicker({ locationId, serviceId, ignoreAppointment, value, onChange, days = 31 }: {
  locationId: string;
  serviceId: string;
  ignoreAppointment?: string;
  value: string | null;
  onChange: (startsAt: string | null) => void;
  days?: number;
}) {
  // Os resultados ficam "carimbados" com a consulta que os gerou; se local/serviço/dia
  // mudarem, o valor antigo deixa de valer sozinho (sem setState síncrono no efeito).
  const daysKey = `${locationId}|${serviceId}|${ignoreAppointment ?? ""}|${days}`;
  const [daysRes, setDaysRes] = useState<{ key: string; list: { day: string; slots: number }[] } | null>(null);
  const [picked, setPicked] = useState<{ key: string; date: string } | null>(null);
  const [slotsRes, setSlotsRes] = useState<{ key: string; slots: { starts_at: string }[] } | null>(null);
  const [loadingDays, startDays] = useTransition();
  const [loadingSlots, startSlots] = useTransition();

  const dayList = daysRes?.key === daysKey ? daysRes.list : null;
  const date = picked?.key === daysKey ? picked.date : (dayList?.find((d) => d.slots > 0)?.day ?? null);
  const slotsKey = `${daysKey}|${date}`;
  const slots = slotsRes?.key === slotsKey ? slotsRes.slots : null;
  const setDate = (d: string) => setPicked({ key: daysKey, date: d });

  useEffect(() => {
    const from = localIsoDate();
    startDays(async () => {
      onChange(null);
      const list = await fetchAvailableDays(locationId, serviceId, from, addDaysIso(from, days));
      setDaysRes({ key: daysKey, list });
    });
    // onChange é callback do pai (identidade instável): não deve disparar nova busca
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [daysKey]);

  useEffect(() => {
    if (!date) return;
    startSlots(async () => {
      const list = await fetchSlots(locationId, serviceId, date, ignoreAppointment);
      setSlotsRes({ key: slotsKey, slots: list });
    });
    // slotsKey já contém local, serviço, dia e agendamento ignorado
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slotsKey]);

  const open = (dayList ?? []).filter((d) => d.slots > 0);

  return (
    <div>
      <h3 className="mb-2 text-sm font-semibold text-ink/80">Data</h3>
      {loadingDays || !dayList ? (
        <p className="flex items-center gap-2 py-6 text-sm text-ink/60"><Loader2 className="size-4 animate-spin" /> Buscando datas…</p>
      ) : open.length === 0 ? (
        <p className="rounded-xl bg-nude/60 p-4 text-sm">Nenhum horário livre nos próximos dias para este local. Tente o outro endereço ou fale com a gente no WhatsApp.</p>
      ) : (
        <div className="-mx-4 flex snap-x gap-2 overflow-x-auto px-4 pb-2" role="listbox" aria-label="Datas disponíveis">
          {open.map((d) => {
            const [, m, dd] = d.day.split("-");
            const sel = d.day === date;
            return (
              <button key={d.day} type="button" role="option" aria-selected={sel} onClick={() => { setDate(d.day); onChange(null); }}
                className={clsx("flex min-w-16 snap-start flex-col items-center rounded-2xl border px-3 py-2 transition-colors",
                  sel ? "border-brand bg-brand text-white" : "border-nude-dark bg-white hover:border-brand")}>
                <span className="text-xs uppercase">{WD[weekdayOfIso(d.day)]}</span>
                <span className="font-display text-2xl font-semibold leading-tight">{dd}</span>
                <span className="text-xs">{MONTHS[Number(m) - 1]}</span>
              </button>
            );
          })}
        </div>
      )}

      {date && (
        <>
          <h3 className="mb-2 mt-5 text-sm font-semibold text-ink/80">Horário</h3>
          {loadingSlots || !slots ? (
            <p className="flex items-center gap-2 py-4 text-sm text-ink/60"><Loader2 className="size-4 animate-spin" /> Buscando horários…</p>
          ) : slots.length === 0 ? (
            <p className="text-sm text-ink/60">Esse dia lotou. Escolha outra data.</p>
          ) : (
            <div className="grid grid-cols-4 gap-2 sm:grid-cols-6" role="listbox" aria-label="Horários disponíveis">
              {slots.map((s) => {
                const sel = s.starts_at === value || (value && new Date(value).getTime() === new Date(s.starts_at).getTime());
                return (
                  <button key={s.starts_at} type="button" role="option" aria-selected={!!sel} onClick={() => onChange(s.starts_at)}
                    className={clsx("min-h-12 rounded-xl border text-base font-medium transition-colors",
                      sel ? "border-brand bg-brand text-white" : "border-nude-dark bg-white hover:border-brand")}>
                    {fmtTime(s.starts_at)}
                  </button>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
}
