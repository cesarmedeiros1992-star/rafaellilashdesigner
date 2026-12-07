import { notFound } from "next/navigation";
import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { fmtDateTime } from "@/lib/format";
import { RescheduleClient } from "./reschedule-client";

export default async function ReagendarPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const profile = await requireProfile();
  const supabase = await createClient();
  const { data: a } = await supabase.from("appointments").select("id, starts_at, location_id, service_id, status, services(name), locations(neighborhood)")
    .eq("id", id).eq("client_id", profile.id).maybeSingle();
  if (!a || !["pending", "confirmed"].includes(a.status)) notFound();
  const svc = a.services as unknown as { name: string };
  const loc = a.locations as unknown as { neighborhood: string };
  return (
    <div>
      <h2 className="text-2xl font-semibold">Reagendar {svc.name}</h2>
      <p className="mb-5 text-sm text-ink/60">Horário atual: {fmtDateTime(a.starts_at)} · {loc.neighborhood}</p>
      <RescheduleClient id={a.id} locationId={a.location_id} serviceId={a.service_id} />
    </div>
  );
}
