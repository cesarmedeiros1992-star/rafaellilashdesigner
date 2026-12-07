"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Check, Loader2, X } from "lucide-react";
import { approveAppointment, rejectAppointment } from "@/app/actions/admin";
import { Button, SubscriberBadge } from "@/components/ui/kit";
import { brl, fmtDate, fmtTime, fmtShortWeekday } from "@/lib/format";
import { waLink } from "@/lib/whatsapp";
import { WhatsAppIcon } from "@/components/site/icons";

export type PendingItem = {
  id: string; starts_at: string; deposit_cents: number; deposit_status: string; price_cents: number; discount_cents: number;
  client_notes: string | null; subscription_id: string | null;
  client: { id: string; full_name: string | null; whatsapp: string | null; no_show_count: number; tags: string[] };
  service: string; location: string; isSubscriber: boolean;
};

/** Aprovar em 1 toque (com sinal: o toque confirma que o Pix chegou). */
export function PendingCard({ a }: { a: PendingItem }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [result, setResult] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const act = (fn: () => ReturnType<typeof approveAppointment>, label: string) => start(async () => {
    const r = await fn();
    if (r.ok) { setResult(label); router.refresh(); } else setError(r.error);
  });
  if (result) return <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">{a.client.full_name}: {result}</div>;
  return (
    <div className="rounded-2xl border border-amber-200 bg-white p-4 shadow-sm">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="flex items-center gap-1.5 truncate font-semibold">{a.client.full_name} {a.isSubscriber && <SubscriberBadge compact />}</p>
          <p className="text-sm text-ink/70">{a.service} · {a.location}</p>
          <p className="text-sm"><span className="capitalize">{fmtShortWeekday(a.starts_at)}</span> {fmtDate(a.starts_at)} às <strong>{fmtTime(a.starts_at)}</strong></p>
          {a.deposit_cents > 0 && a.deposit_status === "awaiting" && <p className="mt-1 text-xs font-medium text-amber-800">Sinal de {brl(a.deposit_cents)} — confira o Pix</p>}
          {a.client.no_show_count > 0 && <p className="text-xs text-red-700">{a.client.no_show_count} falta(s) anteriores</p>}
          {a.client_notes && <p className="mt-1 text-xs italic text-ink/60">“{a.client_notes}”</p>}
        </div>
        <a href={waLink(a.client.whatsapp)} target="_blank" rel="noopener" className="grid size-11 shrink-0 place-items-center rounded-full bg-[#25D366]/10 text-[#128C7E]" aria-label="WhatsApp da cliente">
          <WhatsAppIcon className="size-5" />
        </a>
      </div>
      {error && <p className="mt-2 text-sm text-red-700">{error}</p>}
      <div className="mt-3 grid grid-cols-[1fr_auto] gap-2">
        <Button onClick={() => act(() => approveAppointment(a.id, true), "aprovado ✓")} disabled={pending}>
          {pending ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />}
          {a.deposit_status === "awaiting" ? "Aprovar (sinal recebido)" : "Aprovar"}
        </Button>
        <Button variant="danger" onClick={() => act(() => rejectAppointment(a.id), "recusado")} disabled={pending} aria-label="Recusar"><X className="size-4" /></Button>
      </div>
    </div>
  );
}
