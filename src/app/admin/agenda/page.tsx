import { createClient } from "@/lib/supabase/server";
import { addDaysIso, localIsoDate, localToUtcIso, weekdayOfIso } from "@/lib/format";
import { AgendaView, type AgendaEvent, type View } from "./agenda-view";

export const metadata = { title: "Agenda" };

/** Intervalo exibido conforme a visualização (datas locais do studio). */
function range(view: View, date: string) {
  if (view === "day") return { from: date, to: addDaysIso(date, 1) };
  if (view === "week") {
    const monday = addDaysIso(date, -((weekdayOfIso(date) + 6) % 7));
    return { from: monday, to: addDaysIso(monday, 7) };
  }
  const first = `${date.slice(0, 7)}-01`;
  const gridStart = addDaysIso(first, -((weekdayOfIso(first) + 6) % 7));
  return { from: gridStart, to: addDaysIso(gridStart, 42) };
}

export default async function AgendaPage({ searchParams }: { searchParams: Promise<{ v?: string; data?: string; local?: string; id?: string }> }) {
  const sp = await searchParams;
  const view: View = sp.v === "day" || sp.v === "month" ? sp.v : "week";
  const date = /^\d{4}-\d{2}-\d{2}$/.test(sp.data ?? "") ? sp.data! : localIsoDate();
  const { from, to } = range(view, date);
  const supabase = await createClient();

  let q = supabase.from("appointments")
    .select("id, starts_at, ends_at, blocked_until, status, location_id, subscription_id, deposit_status, client_id, services(name), profiles!appointments_client_id_fkey(full_name), locations(neighborhood)")
    .gte("starts_at", localToUtcIso(from, "00:00")).lt("starts_at", localToUtcIso(to, "00:00"))
    .in("status", ["pending", "confirmed", "done", "no_show"]).order("starts_at");
  if (sp.local) q = q.eq("location_id", sp.local);

  const [{ data: appts }, { data: blocks }, { data: hours }, { data: locations }, { data: services }, { data: clients }, { data: subs }] = await Promise.all([
    q,
    supabase.from("schedule_blocks").select("id, starts_at, ends_at, reason, location_id")
      .lt("starts_at", localToUtcIso(to, "00:00")).gt("ends_at", localToUtcIso(from, "00:00")),
    supabase.from("working_hours").select("location_id, weekday, start_time, end_time"),
    supabase.from("locations").select("id, name, neighborhood").eq("active", true).order("sort_order"),
    supabase.from("services").select("id, name, duration_min").eq("active", true).order("sort_order"),
    supabase.from("profiles").select("id, full_name, whatsapp").eq("role", "client").is("deleted_at", null).order("full_name").limit(2000),
    supabase.from("subscriptions").select("client_id").eq("status", "active"),
  ]);
  const subscriberIds = new Set((subs ?? []).map((s) => s.client_id));
  const events: AgendaEvent[] = (appts ?? []).map((a) => ({
    id: a.id, start: a.starts_at, end: a.ends_at, status: a.status, locationId: a.location_id,
    client: (a.profiles as unknown as { full_name: string })?.full_name ?? "",
    service: (a.services as unknown as { name: string })?.name ?? "",
    location: (a.locations as unknown as { neighborhood: string })?.neighborhood ?? "",
    subscriber: subscriberIds.has(a.client_id) || !!a.subscription_id,
    depositAwaiting: a.deposit_status === "awaiting",
  }));

  return (
    <AgendaView
      view={view} date={date} from={from} to={to} locationFilter={sp.local ?? ""} openId={sp.id ?? null}
      events={events}
      blocks={(blocks ?? []).map((b) => ({ id: b.id, start: b.starts_at, end: b.ends_at, reason: b.reason, locationId: b.location_id }))}
      hours={(hours ?? []).filter((h) => !sp.local || h.location_id === sp.local)}
      locations={locations ?? []} services={services ?? []} clients={clients ?? []}
    />
  );
}
