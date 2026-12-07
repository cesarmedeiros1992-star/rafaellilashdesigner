import Link from "next/link";
import { CalendarPlus, MapPin, Crown } from "lucide-react";
import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getSettings } from "@/lib/data";
import { Alert, Badge, ButtonLink, Card, Empty, buttonClass } from "@/components/ui/kit";
import { APPOINTMENT_STATUS, DEPOSIT_STATUS } from "@/lib/status";
import { brl, fmtDate, fmtIsoDate, fmtTime, fmtWeekday } from "@/lib/format";
import { googleCalendarUrl } from "@/lib/calendar";
import type { Appointment } from "@/lib/types";
import { AppointmentActions } from "./appointment-actions";

export default async function MinhaContaPage() {
  const profile = await requireProfile();
  const supabase = await createClient();
  const [{ data: upcoming }, { data: anam }, { data: sub }, s] = await Promise.all([
    supabase.from("appointments")
      .select("*, services(name, duration_min, kind), locations(name, neighborhood, city, address, maps_url)")
      .eq("client_id", profile.id).in("status", ["pending", "confirmed"]).gte("ends_at", new Date().toISOString())
      .order("starts_at"),
    supabase.from("anamneses").select("review_due_at").eq("client_id", profile.id).order("filled_at", { ascending: false }).limit(1).maybeSingle(),
    supabase.from("subscriptions").select("id, status, next_billing_date, plans(name)").eq("client_id", profile.id).neq("status", "cancelled").maybeSingle(),
    getSettings(),
  ]);
  let credits = 0;
  if (sub) {
    const { count } = await supabase.from("session_credits").select("id", { count: "exact", head: true })
      .eq("subscription_id", sub.id).eq("status", "available").gt("expires_at", new Date().toISOString());
    credits = count ?? 0;
  }
  const list = (upcoming ?? []) as Appointment[];
  const reviewDue = anam && anam.review_due_at <= new Date().toISOString().slice(0, 10);
  const plan = sub?.plans as unknown as { name: string } | null;

  return (
    <div className="space-y-5">
      {!anam && (
        <Alert tone="warning">
          Preencha sua <strong>ficha de anamnese</strong> antes do primeiro atendimento.{" "}
          <Link href="/anamnese" className="font-semibold underline">Preencher agora</Link>
        </Alert>
      )}
      {reviewDue && (
        <Alert tone="info">Já faz um ano da sua ficha de anamnese. <Link href="/anamnese" className="font-semibold underline">Revisar</Link></Alert>
      )}
      {sub && (
        <Link href="/minha-conta/assinatura" className="block rounded-2xl border border-gold/60 bg-gradient-to-br from-[#fbf3e4] to-white p-4">
          <p className="flex items-center gap-2 font-semibold"><Crown className="size-5 text-gold" /> {plan?.name}</p>
          {sub.status === "active" ? (
            <p className="text-sm text-ink/70">{credits} sessão(ões) disponível(is) · próxima cobrança {fmtIsoDate(sub.next_billing_date)}</p>
          ) : (
            <p className="text-sm font-medium text-red-700">Assinatura {sub.status === "paused" ? "pausada" : "com pagamento pendente"} — toque para ver</p>
          )}
        </Link>
      )}

      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-semibold">Próximos agendamentos</h2>
        <ButtonLink href="/agendar" size="sm">Novo agendamento</ButtonLink>
      </div>
      {list.length === 0 ? (
        <Empty>Você não tem horários marcados. <Link href="/agendar" className="font-semibold text-brand">Agendar agora</Link></Empty>
      ) : (
        list.map((a) => {
          const st = APPOINTMENT_STATUS[a.status];
          const loc = a.locations!;
          const lateLimit = new Date(new Date(a.starts_at).getTime() - s.cancel_window_hours * 3600_000);
          const withinPolicy = a.status === "pending" || new Date() < lateLimit;
          return (
            <Card key={a.id} className="space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="text-lg font-semibold">{a.services?.name}</p>
                  <p className="capitalize text-ink/80">{fmtWeekday(a.starts_at)}, {fmtDate(a.starts_at)} às <strong>{fmtTime(a.starts_at)}</strong></p>
                </div>
                <Badge className={st.className}>{st.label}</Badge>
              </div>
              <a href={loc.maps_url ?? "#"} target="_blank" rel="noopener" className="flex items-center gap-1.5 text-sm text-ink/70 hover:text-brand">
                <MapPin className="size-4 text-brand" /> {loc.neighborhood}, {loc.city}
              </a>
              <p className="text-sm text-ink/70">
                {a.subscription_id ? "Sessão do plano" : brl(a.price_cents - a.discount_cents)}
                {a.deposit_cents > 0 && <> · {DEPOSIT_STATUS[a.deposit_status]} ({brl(a.deposit_cents)})</>}
              </p>
              {a.deposit_status === "awaiting" && s.pix_key && (
                <p className="rounded-lg bg-nude/60 p-2 text-sm">Pague o sinal via Pix: <strong>{s.pix_key}</strong></p>
              )}
              <div className="flex flex-wrap gap-2">
                <a target="_blank" rel="noopener" className={buttonClass("secondary", "sm")}
                   href={googleCalendarUrl({ title: `${a.services?.name} — Rafaelli Lash`, start: a.starts_at, end: a.ends_at, location: `${loc.neighborhood}, ${loc.city}` })}>
                  <CalendarPlus className="size-4" /> Google
                </a>
                <a className={buttonClass("secondary", "sm")} href={`/api/ics/${a.id}`}><CalendarPlus className="size-4" /> .ics</a>
                <AppointmentActions id={a.id} withinPolicy={withinPolicy} confirmed={a.status === "confirmed"}
                  presenceConfirmed={!!a.presence_confirmed_at} isSubscription={!!a.subscription_id}
                  hasPaidDeposit={a.deposit_status === "paid"} cancelHours={s.cancel_window_hours} whatsapp={s.whatsapp} />
              </div>
            </Card>
          );
        })
      )}
    </div>
  );
}
