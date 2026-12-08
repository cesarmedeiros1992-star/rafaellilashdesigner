"use client";
import { NewClientForm } from "@/components/admin/new-client-form";
import Link from "next/link";
import clsx from "clsx";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { Ban, ChevronLeft, ChevronRight, Crown, Loader2, Plus, X } from "lucide-react";
import {
  approveAppointment, cancelAppointmentAdmin, completeAppointment, createBlock, createManualAppointment,
  getAppointmentDetail, markNoShow, rejectAppointment, rescheduleAppointmentAdmin, saveAdminNotes,
} from "@/app/actions/admin";
import { Alert, Badge, Button, Checkbox, Field, Input, Select, SubscriberBadge, Textarea } from "@/components/ui/kit";
import { APPOINTMENT_STATUS, DEPOSIT_STATUS, PAYMENT_METHODS, WEEKDAYS } from "@/lib/status";
import { addDaysIso, brl, fmtDate, fmtDateTime, fmtPhone, fmtTime, localIsoDate, localToUtcIso, weekdayOfIso } from "@/lib/format";
import { waLink } from "@/lib/whatsapp";

export type View = "day" | "week" | "month";
export type AgendaEvent = { id: string; start: string; end: string; status: string; locationId: string; client: string; service: string;
  location: string; subscriber: boolean; depositAwaiting: boolean };
type Block = { id: string; start: string; end: string; reason: string | null; locationId: string | null };
type Hours = { location_id: string; weekday: number; start_time: string; end_time: string };

const START_H = 7, END_H = 21, PX = 1.1, SNAP = 15; // px por minuto; encaixe de 15 min
const MONTHS = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];

/** Minutos desde 00:00 no fuso do studio */
function localMinutes(iso: string) {
  const [h, m] = new Intl.DateTimeFormat("en-GB", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit", hour12: false })
    .format(new Date(iso)).split(":").map(Number);
  return (h % 24) * 60 + m;
}
const toHHMM = (min: number) => `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;
const hm = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));

export function AgendaView(props: {
  view: View; date: string; from: string; to: string; locationFilter: string; openId: string | null;
  events: AgendaEvent[]; blocks: Block[]; hours: Hours[];
  locations: { id: string; name: string; neighborhood: string }[]; services: { id: string; name: string; duration_min: number }[];
  clients: { id: string; full_name: string | null; whatsapp: string | null }[];
}) {
  const router = useRouter();
  const [selected, setSelected] = useState<string | null>(props.openId);
  const [modal, setModal] = useState<null | "new" | "block">(null);
  const [flash, setFlash] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const [, start] = useTransition();

  const nav = (patch: Partial<{ v: View; data: string; local: string }>) => {
    const p = new URLSearchParams({ v: props.view, data: props.date, ...(props.locationFilter ? { local: props.locationFilter } : {}) });
    Object.entries(patch).forEach(([k, v]) => (v ? p.set(k, v) : p.delete(k)));
    router.push(`/admin/agenda?${p.toString()}`);
  };
  const step = props.view === "day" ? 1 : props.view === "week" ? 7 : 0;
  const move = (dir: number) => {
    if (step) return nav({ data: addDaysIso(props.date, dir * step) });
    const [y, m] = props.date.split("-").map(Number);
    const d = new Date(Date.UTC(y, m - 1 + dir, 1));
    nav({ data: d.toISOString().slice(0, 10) });
  };
  const days = props.view === "day" ? [props.date] : props.view === "week" ? Array.from({ length: 7 }, (_, i) => addDaysIso(props.from, i)) : [];

  const title = props.view === "month"
    ? `${MONTHS[Number(props.date.slice(5, 7)) - 1]} ${props.date.slice(0, 4)}`
    : props.view === "day" ? `${WEEKDAYS[weekdayOfIso(props.date)]}, ${props.date.split("-").reverse().join("/")}`
    : `${props.from.split("-").reverse().slice(0, 2).join("/")} – ${addDaysIso(props.from, 6).split("-").reverse().slice(0, 2).join("/")}`;

  const onDrop = (id: string, day: string, minutes: number) => {
    const ev = props.events.find((e) => e.id === id)!;
    const newStart = localToUtcIso(day, toHHMM(minutes));
    if (new Date(newStart).getTime() === new Date(ev.start).getTime()) return;
    if (!confirm(`Mover ${ev.client} para ${fmtDateTime(newStart)}?`)) return;
    start(async () => {
      const r = await rescheduleAppointmentAdmin(id, newStart);
      setFlash(r.ok ? { tone: "success", text: "Horário alterado. A cliente será avisada." } : { tone: "error", text: r.error });
      router.refresh();
    });
  };

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <h1 className="mr-auto text-2xl font-semibold capitalize sm:text-3xl">{title}</h1>
        <div className="flex rounded-full border border-nude-dark bg-white p-1">
          {(["day", "week", "month"] as View[]).map((v) => (
            <button key={v} onClick={() => nav({ v })} className={clsx("min-h-9 rounded-full px-3 text-sm", props.view === v ? "bg-ink text-white" : "text-ink/70")}>
              {v === "day" ? "Dia" : v === "week" ? "Semana" : "Mês"}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-1">
          <Button size="sm" variant="secondary" onClick={() => move(-1)} aria-label="Anterior"><ChevronLeft className="size-4" /></Button>
          <Button size="sm" variant="secondary" onClick={() => nav({ data: localIsoDate() })}>Hoje</Button>
          <Button size="sm" variant="secondary" onClick={() => move(1)} aria-label="Próximo"><ChevronRight className="size-4" /></Button>
        </div>
      </div>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Select className="!min-h-10 w-auto text-sm" value={props.locationFilter} onChange={(e) => nav({ local: e.target.value })} aria-label="Filtrar por local">
          <option value="">Todos os locais</option>
          {props.locations.map((l) => <option key={l.id} value={l.id}>{l.neighborhood}</option>)}
        </Select>
        <Button size="sm" onClick={() => setModal("new")}><Plus className="size-4" /> Agendamento</Button>
        <Button size="sm" variant="secondary" onClick={() => setModal("block")}><Ban className="size-4" /> Bloquear</Button>
        <div className="ml-auto hidden flex-wrap gap-2 text-xs md:flex">
          {["pending", "confirmed", "done", "no_show"].map((s) => (
            <span key={s} className="flex items-center gap-1"><span className="size-2.5 rounded-full" style={{ background: APPOINTMENT_STATUS[s].color }} />{APPOINTMENT_STATUS[s].label}</span>
          ))}
          <span className="flex items-center gap-1"><Crown className="size-3 text-gold" /> Assinante</span>
        </div>
      </div>
      {flash && <Alert tone={flash.tone} className="mb-3">{flash.text}</Alert>}

      {props.view === "month" ? (
        <MonthGrid {...props} onPickDay={(d) => nav({ v: "day", data: d })} />
      ) : (
        <TimeGrid days={days} events={props.events} blocks={props.blocks} hours={props.hours} onSelect={setSelected} onDrop={onDrop} locationFilter={props.locationFilter} />
      )}

      {selected && <DetailDrawer id={selected} onClose={() => setSelected(null)} onChanged={(t) => { setFlash({ tone: "success", text: t }); router.refresh(); }} />}
      {modal === "new" && <NewAppointmentModal {...props} onClose={() => setModal(null)} onDone={(t) => { setModal(null); setFlash({ tone: "success", text: t }); router.refresh(); }} />}
      {modal === "block" && <BlockModal locations={props.locations} date={props.date} onClose={() => setModal(null)}
        onDone={(t) => { setModal(null); setFlash({ tone: "success", text: t }); router.refresh(); }} />}
    </div>
  );
}

function TimeGrid({ days, events, blocks, hours, onSelect, onDrop, locationFilter }: {
  days: string[]; events: AgendaEvent[]; blocks: Block[]; hours: Hours[]; locationFilter: string;
  onSelect: (id: string) => void; onDrop: (id: string, day: string, minutes: number) => void;
}) {
  const height = (END_H - START_H) * 60 * PX;
  const today = localIsoDate();
  const drag = useRef<{ id: string; x: number; y: number; moved: boolean; startMin: number; draggable: boolean } | null>(null);
  const [ghost, setGhost] = useState<{ id: string; dx: number; dy: number } | null>(null);

  useEffect(() => {
    const up = (e: PointerEvent) => {
      const d = drag.current;
      drag.current = null;
      setGhost(null);
      if (!d) return;
      if (!d.moved) return onSelect(d.id);
      if (!d.draggable) return;
      const col = document.elementsFromPoint(e.clientX, e.clientY).find((el) => (el as HTMLElement).dataset?.day) as HTMLElement | undefined;
      if (!col) return;
      const rect = col.getBoundingClientRect();
      const dyMin = (e.clientY - d.y) / PX;
      const minutes = Math.round((d.startMin + dyMin) / SNAP) * SNAP;
      const clamped = Math.max(START_H * 60, Math.min(END_H * 60 - SNAP, minutes));
      if (e.clientY < rect.top - 50 || e.clientY > rect.bottom + 50) return;
      onDrop(d.id, col.dataset.day!, clamped);
    };
    const mv = (e: PointerEvent) => {
      const d = drag.current;
      if (!d) return;
      const dx = e.clientX - d.x, dy = e.clientY - d.y;
      if (Math.abs(dx) + Math.abs(dy) > 6) d.moved = true;
      if (d.moved && d.draggable) setGhost({ id: d.id, dx, dy: Math.round(dy / (SNAP * PX)) * SNAP * PX });
    };
    window.addEventListener("pointerup", up);
    window.addEventListener("pointermove", mv);
    return () => { window.removeEventListener("pointerup", up); window.removeEventListener("pointermove", mv); };
  }, [onDrop, onSelect]);

  return (
    <div className="overflow-x-auto rounded-2xl border border-nude-dark/70 bg-white">
      <div className="grid" style={{ gridTemplateColumns: `48px repeat(${days.length}, minmax(${days.length > 1 ? 110 : 240}px, 1fr))` }}>
        <div className="sticky left-0 z-10 border-b border-nude-dark/60 bg-white" />
        {days.map((d) => (
          <div key={d} className={clsx("border-b border-l border-nude-dark/60 px-2 py-2 text-center text-sm", d === today && "bg-nude/60 font-semibold")}>
            {WEEKDAYS[weekdayOfIso(d)].slice(0, 3)} <span className="font-display text-lg">{d.slice(8, 10)}</span>
          </div>
        ))}
        <div className="sticky left-0 z-10 bg-white" style={{ height }}>
          {Array.from({ length: END_H - START_H }, (_, i) => (
            <div key={i} className="absolute -translate-y-2 pl-1 text-[11px] text-ink/45" style={{ top: i * 60 * PX }}>{String(START_H + i).padStart(2, "0")}h</div>
          ))}
        </div>
        {days.map((d) => {
          const wd = weekdayOfIso(d);
          const dayHours = hours.filter((h) => h.weekday === wd);
          const dayEvents = events.filter((e) => localIsoDate(new Date(e.start)) === d);
          const dayBlocks = blocks.filter((b) => (!locationFilter || !b.locationId || b.locationId === locationFilter)
            && new Date(b.start) < new Date(localToUtcIso(addDaysIso(d, 1), "00:00")) && new Date(b.end) > new Date(localToUtcIso(d, "00:00")));
          return (
            <div key={d} data-day={d} className="agenda-grid relative border-l border-nude-dark/60 bg-stone-100/70" style={{ height, backgroundSize: `100% ${60 * PX}px` }}>
              {dayHours.map((h, i) => (
                <div key={i} className="absolute inset-x-0 bg-white" style={{ top: (hm(h.start_time) - START_H * 60) * PX, height: (hm(h.end_time) - hm(h.start_time)) * PX }} />
              ))}
              {dayBlocks.map((b) => {
                const s = localIsoDate(new Date(b.start)) < d ? START_H * 60 : Math.max(START_H * 60, localMinutes(b.start));
                const e = localIsoDate(new Date(b.end)) > d ? END_H * 60 : Math.min(END_H * 60, localMinutes(b.end));
                return (
                  <div key={b.id} title={b.reason ?? "Bloqueado"} className="absolute inset-x-0 z-[1] flex items-start justify-center overflow-hidden bg-[repeating-linear-gradient(135deg,#e7e0dc,#e7e0dc_6px,#f4efec_6px,#f4efec_12px)] pt-1 text-[11px] text-ink/60"
                       style={{ top: (s - START_H * 60) * PX, height: Math.max(e - s, 15) * PX }}>
                    <Ban className="mr-1 size-3" />{b.reason ?? "Bloqueado"}
                  </div>
                );
              })}
              {dayEvents.map((ev) => {
                const s = localMinutes(ev.start), e = localMinutes(ev.end);
                const st = APPOINTMENT_STATUS[ev.status];
                const g = ghost?.id === ev.id ? ghost : null;
                const draggable = ev.status === "pending" || ev.status === "confirmed";
                return (
                  <button key={ev.id} type="button"
                    onPointerDown={(e) => { if (e.button !== 0) return; drag.current = { id: ev.id, x: e.clientX, y: e.clientY, moved: false, startMin: s, draggable }; }}
                    onClick={(e) => e.preventDefault()}
                    className={clsx("absolute inset-x-1 z-[2] overflow-hidden rounded-lg border-l-4 px-1.5 py-1 text-left text-xs shadow-sm",
                      draggable ? "cursor-grab touch-none active:cursor-grabbing" : "cursor-pointer", g && "z-10 opacity-80 shadow-lg", ev.status === "done" && "opacity-75")}
                    style={{ top: (s - START_H * 60) * PX, height: Math.max((e - s) * PX, 22), borderColor: st.color, background: `${st.color}1f`,
                             transform: g ? `translate(${g.dx}px, ${g.dy}px)` : undefined }}
                    aria-label={`${fmtTime(ev.start)} ${ev.client}, ${ev.service}, ${st.label}`}>
                    <span className="flex items-center gap-1 font-semibold">
                      {ev.subscriber && <Crown className="size-3 shrink-0 text-gold" aria-label="Assinante" />}
                      <span className="truncate">{fmtTime(ev.start)} {ev.client}</span>
                    </span>
                    <span className="block truncate text-ink/70">{ev.service}</span>
                    {!locationFilter && <span className="block truncate text-ink/50">{ev.location}</span>}
                  </button>
                );
              })}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function MonthGrid({ from, date, events, onPickDay }: { from: string; date: string; events: AgendaEvent[]; onPickDay: (d: string) => void }) {
  const month = date.slice(0, 7);
  const today = localIsoDate();
  return (
    <div className="grid grid-cols-7 overflow-hidden rounded-2xl border border-nude-dark/70 bg-white text-sm">
      {["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"].map((w) => <div key={w} className="border-b border-nude-dark/60 py-2 text-center text-xs font-semibold text-ink/60">{w}</div>)}
      {Array.from({ length: 42 }, (_, i) => addDaysIso(from, i)).map((d) => {
        const list = events.filter((e) => localIsoDate(new Date(e.start)) === d);
        return (
          <button key={d} onClick={() => onPickDay(d)} className={clsx("min-h-20 border-b border-l border-nude-dark/40 p-1.5 text-left align-top hover:bg-nude/50 sm:min-h-24",
            d.slice(0, 7) !== month && "bg-stone-50 text-ink/35", d === today && "bg-nude/60")}>
            <span className="font-semibold">{Number(d.slice(8))}</span>
            <span className="mt-1 flex flex-wrap gap-0.5">
              {list.slice(0, 8).map((e) => <span key={e.id} className="size-2 rounded-full" style={{ background: APPOINTMENT_STATUS[e.status].color }} />)}
            </span>
            {list.length > 0 && <span className="mt-0.5 block text-[11px] text-ink/60">{list.length} atend.</span>}
          </button>
        );
      })}
    </div>
  );
}

type Detail = NonNullable<Awaited<ReturnType<typeof getAppointmentDetail>>>;

function DetailDrawer({ id, onClose, onChanged }: { id: string; onClose: () => void; onChanged: (t: string) => void }) {
  const [d, setD] = useState<Detail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [method, setMethod] = useState("pix");
  const [paid, setPaid] = useState("");
  const [installments, setInstallments] = useState(2);
  const [policy, setPolicy] = useState(false);
  const [notes, setNotes] = useState("");
  const [pending, start] = useTransition();

  useEffect(() => { start(async () => { const r = await getAppointmentDetail(id); setD(r); setNotes((r?.appointment.admin_notes as string) ?? ""); }); }, [id]);

  const run = (fn: () => Promise<{ ok: boolean; error?: string; message?: string }>) => start(async () => {
    setError(null);
    const r = await fn();
    if (r.ok) { onChanged(r.message ?? "Feito."); onClose(); } else setError(r.error ?? "Erro");
  });

  const a = d?.appointment;
  const p = a?.profiles as { id: string; full_name: string; whatsapp: string; email: string; tags: string[]; no_show_count: number; late_cancel_count: number } | undefined;
  const sub = d?.subscription as { status: string; plans: { name: string } } | null | undefined;
  const anam = d?.anamnesis as Record<string, unknown> | null | undefined;
  const alerts = anam ? [
    anam.allergy_cyanoacrylate && "Alergia a cola/cianoacrilato", anam.allergy_latex && "Alergia a látex", anam.allergy_tape && "Alergia a esparadrapo",
    anam.allergy_other && `Alergia: ${anam.allergy_other}`, anam.eye_sensitivity && "Sensibilidade ocular", anam.contact_lenses && "Usa lentes de contato",
    anam.recent_eye_surgery && "Cirurgia ocular recente", anam.eye_infection && "Conjuntivite/blefarite", anam.pregnant_or_breastfeeding && "Gestante/amamentando",
    anam.eye_drops_or_medication && `Medicação: ${anam.eye_drops_or_medication}`, anam.rubs_eyes && "Costuma coçar os olhos",
  ].filter(Boolean) as string[] : [];
  const active = a && (a.status === "pending" || a.status === "confirmed");
  const due = a ? Math.max(a.price_cents - a.discount_cents - (a.deposit_status === "paid" ? a.deposit_cents : 0), 0) : 0;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-ink/30" onClick={onClose}>
      <aside className="h-full w-full max-w-md overflow-y-auto bg-cream p-5 shadow-xl" onClick={(e) => e.stopPropagation()} aria-label="Detalhes do agendamento">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-2xl font-semibold">Agendamento</h2>
          <button onClick={onClose} className="grid size-11 place-items-center rounded-full hover:bg-nude" aria-label="Fechar"><X className="size-5" /></button>
        </div>
        {!a || !p ? <p className="flex items-center gap-2 text-sm"><Loader2 className="size-4 animate-spin" /> Carregando…</p> : (
          <div className="space-y-4">
            <div className="rounded-2xl bg-white p-4">
              <div className="flex items-start justify-between gap-2">
                <Link href={`/admin/clientes/${p.id}`} className="text-xl font-semibold hover:text-brand">{p.full_name}</Link>
                <Badge className={APPOINTMENT_STATUS[a.status].className}>{APPOINTMENT_STATUS[a.status].label}</Badge>
              </div>
              {sub?.status === "active" && <p className="mt-1 flex items-center gap-2 text-sm"><SubscriberBadge /> {sub.plans?.name}</p>}
              {sub && sub.status !== "active" && <p className="mt-1 text-sm font-medium text-red-700">Assinatura: {sub.status}</p>}
              <p className="mt-2 text-sm">{(a.services as { name: string }).name} · {(a.locations as { neighborhood: string }).neighborhood}</p>
              <p className="text-sm font-medium">{fmtDateTime(a.starts_at)} – {fmtTime(a.ends_at)}</p>
              <p className="mt-1 text-sm text-ink/70">
                {a.subscription_id ? "Sessão do plano" : brl(a.price_cents - a.discount_cents)}
                {a.deposit_cents > 0 && ` · ${DEPOSIT_STATUS[a.deposit_status]} ${brl(a.deposit_cents)}`}
                {a.source === "manual" && " · manual"}
              </p>
              <div className="mt-2 flex flex-wrap gap-2 text-sm">
                <a href={waLink(p.whatsapp)} target="_blank" rel="noopener" className="font-medium text-[#128C7E]">WhatsApp {fmtPhone(p.whatsapp)}</a>
              </div>
              {(p.no_show_count > 0 || p.late_cancel_count > 0) && <p className="mt-1 text-xs text-red-700">{p.no_show_count} falta(s) · {p.late_cancel_count} cancelamento(s) tardio(s)</p>}
              {a.client_notes && <p className="mt-2 rounded-lg bg-nude/60 p-2 text-sm italic">“{a.client_notes}”</p>}
            </div>

            <div className={clsx("rounded-2xl p-4 text-sm", !anam ? "bg-amber-50 text-amber-900" : alerts.length ? "bg-red-50 text-red-900" : "bg-emerald-50 text-emerald-900")}>
              <p className="font-semibold">Anamnese</p>
              {!anam ? <p>Ainda não preenchida — peça para a cliente preencher antes do atendimento.</p>
                : alerts.length ? <ul className="mt-1 list-disc pl-4">{alerts.map((x) => <li key={x}>{x}</li>)}</ul>
                : <p>Sem restrições informadas (atualizada em {fmtDate(anam.filled_at as string)}).</p>}
            </div>

            {error && <Alert tone="error">{error}</Alert>}

            {a.status === "pending" && (
              <div className="grid grid-cols-2 gap-2">
                <Button onClick={() => run(() => approveAppointment(a.id, true))} disabled={pending}>{a.deposit_status === "awaiting" ? "Aprovar (sinal ok)" : "Aprovar"}</Button>
                <Button variant="danger" onClick={() => run(() => rejectAppointment(a.id))} disabled={pending}>Recusar</Button>
              </div>
            )}

            {active && (
              <div className="space-y-3 rounded-2xl bg-white p-4">
                <p className="font-semibold">Finalizar atendimento</p>
                <p className="text-sm text-ink/70">A receber: <strong>{brl(due)}</strong>{a.deposit_status === "paid" && ` (sinal de ${brl(a.deposit_cents)} já abatido)`}</p>
                {due > 0 && (
                  <div className="grid grid-cols-2 gap-2">
                    <Select value={method} onChange={(e) => setMethod(e.target.value)} aria-label="Forma de pagamento">
                      {["pix", "cash", "debit", "credit", "credit_installments"].map((m) => <option key={m} value={m}>{PAYMENT_METHODS[m]}</option>)}
                    </Select>
                    <Input inputMode="decimal" placeholder={(due / 100).toFixed(2).replace(".", ",")} value={paid} onChange={(e) => setPaid(e.target.value)} aria-label="Valor recebido" />
                    {method === "credit_installments" && (
                      <Select value={installments} onChange={(e) => setInstallments(Number(e.target.value))} aria-label="Parcelas">
                        {[2, 3].map((n) => <option key={n} value={n}>{n}x</option>)}
                      </Select>
                    )}
                  </div>
                )}
                <div className="grid grid-cols-2 gap-2">
                  <Button variant="dark" onClick={() => run(() => completeAppointment(a.id, method, paid, method === "credit_installments" ? installments : 1))} disabled={pending}>Realizado</Button>
                  <Button variant="secondary" onClick={() => { if (confirm("Registrar falta?")) run(() => markNoShow(a.id)); }} disabled={pending}>Não compareceu</Button>
                </div>
              </div>
            )}

            {active && (
              <div className="space-y-2 rounded-2xl bg-white p-4">
                <p className="font-semibold">Cancelar</p>
                <Checkbox checked={policy} onChange={(e) => setPolicy(e.target.checked)} label="Aplicar política (reter sinal / consumir sessão)" />
                <Button variant="danger" size="sm" onClick={() => { const r = prompt("Motivo do cancelamento:") ?? ""; run(() => cancelAppointmentAdmin(a.id, r, policy)); }} disabled={pending}>Cancelar agendamento</Button>
              </div>
            )}

            <div className="space-y-2 rounded-2xl bg-white p-4">
              <label htmlFor="adm-notes" className="font-semibold">Observações internas</label>
              <Textarea id="adm-notes" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
              <Button size="sm" variant="secondary" onClick={() => start(async () => { await saveAdminNotes(a.id, notes); })}>Salvar observação</Button>
            </div>

            {d.history.length > 0 && (
              <details className="text-xs text-ink/60">
                <summary className="cursor-pointer">Histórico</summary>
                <ul className="mt-1 space-y-0.5">{d.history.map((h, i) => <li key={i}>{fmtDateTime(h.created_at)} — {h.from_status ?? "novo"} → {h.to_status} {h.note && `(${h.note})`}</li>)}</ul>
              </details>
            )}
          </div>
        )}
      </aside>
    </div>
  );
}

function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 grid place-items-end bg-ink/30 sm:place-items-center" onClick={onClose}>
      <div className="max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-cream p-5 sm:rounded-3xl" onClick={(e) => e.stopPropagation()} role="dialog" aria-label={title}>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-2xl font-semibold">{title}</h2>
          <button onClick={onClose} className="grid size-11 place-items-center rounded-full hover:bg-nude" aria-label="Fechar"><X className="size-5" /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

function NewAppointmentModal({ locations, services, clients, date, onClose, onDone }: {
  locations: { id: string; neighborhood: string }[]; services: { id: string; name: string }[];
  clients: { id: string; full_name: string | null; whatsapp: string | null }[]; date: string; onClose: () => void; onDone: (t: string) => void;
}) {
  const [search, setSearch] = useState("");
  const [clientId, setClientId] = useState("");
  const [creating, setCreating] = useState(false);
  const [extra, setExtra] = useState<{ id: string; full_name: string | null; whatsapp: string | null }[]>([]);
  const allClients = [...extra, ...clients];
  const [v, setV] = useState({ locationId: locations[0]?.id ?? "", serviceId: services[0]?.id ?? "", date, time: "09:00", useCredit: true, notes: "" });
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const matches = search.length >= 2 ? allClients.filter((c) => (c.full_name ?? "").toLowerCase().includes(search.toLowerCase()) || (c.whatsapp ?? "").includes(search.replace(/\D/g, "") || "#")).slice(0, 8) : [];
  const chosen = allClients.find((c) => c.id === clientId);
  return (
    <Modal title="Novo agendamento" onClose={onClose}>
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); start(async () => {
        if (!clientId) return setError("Escolha a cliente.");
        const r = await createManualAppointment({ clientId, ...v });
        if (r.ok) onDone(r.message ?? "Criado."); else setError(r.error);
      }); }}>
        <Field label="Cliente" htmlFor="na-client" hint="Busque pelo nome ou WhatsApp. Cliente nova? Cadastre aqui mesmo.">
          {chosen ? (
            <div className="flex min-h-12 items-center justify-between rounded-xl border border-brand bg-white px-4">
              <span>{chosen.full_name}</span><button type="button" className="text-sm text-brand" onClick={() => setClientId("")}>Trocar</button>
            </div>
          ) : (
            <>
              <Input id="na-client" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Digite para buscar" autoComplete="off" />
              {matches.length > 0 && (
                <ul className="mt-1 rounded-xl border border-nude-dark bg-white">
                  {matches.map((c) => <li key={c.id}><button type="button" className="flex min-h-11 w-full items-center justify-between px-4 text-left text-sm hover:bg-nude" onClick={() => setClientId(c.id)}>
                    {c.full_name}<span className="text-ink/50">{fmtPhone(c.whatsapp)}</span></button></li>)}
                </ul>
              )}
              {creating ? (
                <div className="mt-2 rounded-2xl border border-brand/40 bg-nude/30 p-3">
                  <div className="mb-2 flex items-center justify-between">
                    <p className="text-sm font-semibold">Nova cliente</p>
                    <button type="button" className="text-sm text-ink/60" onClick={() => setCreating(false)}>Cancelar</button>
                  </div>
                  <NewClientForm compact initialName={/\d/.test(search) ? "" : search}
                    onCreated={(c) => { setExtra((x) => [c, ...x]); setClientId(c.id); setCreating(false); setSearch(""); }} />
                </div>
              ) : (
                <button type="button" className="mt-2 text-sm font-medium text-brand" onClick={() => setCreating(true)}>
                  + Cadastrar nova cliente{search.length >= 2 && !/\d/.test(search) ? ` “${search}”` : ""}
                </button>
              )}
            </>
          )}
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Local" htmlFor="na-loc"><Select id="na-loc" value={v.locationId} onChange={(e) => setV({ ...v, locationId: e.target.value })}>
            {locations.map((l) => <option key={l.id} value={l.id}>{l.neighborhood}</option>)}</Select></Field>
          <Field label="Serviço" htmlFor="na-svc"><Select id="na-svc" value={v.serviceId} onChange={(e) => setV({ ...v, serviceId: e.target.value })}>
            {services.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select></Field>
          <Field label="Data" htmlFor="na-date"><Input id="na-date" type="date" value={v.date} onChange={(e) => setV({ ...v, date: e.target.value })} /></Field>
          <Field label="Horário" htmlFor="na-time"><Input id="na-time" type="time" step={900} value={v.time} onChange={(e) => setV({ ...v, time: e.target.value })} /></Field>
        </div>
        <Checkbox checked={v.useCredit} onChange={(e) => setV({ ...v, useCredit: e.target.checked })} label="Se for assinante, debitar uma sessão do plano" />
        <Field label="Observações" htmlFor="na-notes"><Textarea id="na-notes" rows={2} value={v.notes} onChange={(e) => setV({ ...v, notes: e.target.value })} /></Field>
        {error && <Alert tone="error">{error}</Alert>}
        <Button type="submit" size="lg" className="w-full" disabled={pending}>{pending && <Loader2 className="size-4 animate-spin" />} Criar (já confirmado)</Button>
      </form>
    </Modal>
  );
}

function BlockModal({ locations, date, onClose, onDone }: { locations: { id: string; neighborhood: string }[]; date: string; onClose: () => void; onDone: (t: string) => void }) {
  const [v, setV] = useState({ locationId: "", startDate: date, endDate: date, wholeDay: true, startTime: "09:00", endTime: "12:00", reason: "" });
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <Modal title="Bloquear agenda" onClose={onClose}>
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); start(async () => {
        const r = await createBlock({ locationId: v.locationId || null, startDate: v.startDate, endDate: v.endDate,
          startTime: v.wholeDay ? undefined : v.startTime, endTime: v.wholeDay ? undefined : v.endTime, reason: v.reason });
        if (r.ok) onDone(r.message ?? "Bloqueado."); else setError(r.error);
      }); }}>
        <Field label="Local" htmlFor="bl-loc"><Select id="bl-loc" value={v.locationId} onChange={(e) => setV({ ...v, locationId: e.target.value })}>
          <option value="">Todos os locais</option>{locations.map((l) => <option key={l.id} value={l.id}>{l.neighborhood}</option>)}</Select></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="De" htmlFor="bl-s"><Input id="bl-s" type="date" value={v.startDate} onChange={(e) => setV({ ...v, startDate: e.target.value, endDate: e.target.value > v.endDate ? e.target.value : v.endDate })} /></Field>
          <Field label="Até" htmlFor="bl-e"><Input id="bl-e" type="date" value={v.endDate} min={v.startDate} onChange={(e) => setV({ ...v, endDate: e.target.value })} /></Field>
        </div>
        <Checkbox checked={v.wholeDay} onChange={(e) => setV({ ...v, wholeDay: e.target.checked })} label="Dia(s) inteiro(s)" />
        {!v.wholeDay && (
          <div className="grid grid-cols-2 gap-3">
            <Field label="Das" htmlFor="bl-st"><Input id="bl-st" type="time" step={900} value={v.startTime} onChange={(e) => setV({ ...v, startTime: e.target.value })} /></Field>
            <Field label="Às" htmlFor="bl-et"><Input id="bl-et" type="time" step={900} value={v.endTime} onChange={(e) => setV({ ...v, endTime: e.target.value })} /></Field>
          </div>
        )}
        <Field label="Motivo (opcional)" htmlFor="bl-r"><Input id="bl-r" placeholder="Férias, feriado, curso…" value={v.reason} onChange={(e) => setV({ ...v, reason: e.target.value })} /></Field>
        <p className="text-xs text-ink/60">Agendamentos já existentes no período continuam na agenda: reagende ou cancele se precisar.</p>
        {error && <Alert tone="error">{error}</Alert>}
        <Button type="submit" size="lg" className="w-full" disabled={pending}>{pending && <Loader2 className="size-4 animate-spin" />} Bloquear</Button>
      </form>
    </Modal>
  );
}

