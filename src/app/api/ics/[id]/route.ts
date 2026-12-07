import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { buildIcs } from "@/lib/calendar";

/** Arquivo .ics do agendamento (RLS garante que só a dona — ou a ADM — baixa). */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: a } = await supabase
    .from("appointments")
    .select("id, starts_at, ends_at, services(name), locations(name, neighborhood, city, address)")
    .eq("id", id)
    .maybeSingle();
  if (!a) return new NextResponse("Não encontrado", { status: 404 });
  const svc = a.services as unknown as { name: string } | null;
  const loc = a.locations as unknown as { name: string; neighborhood: string; city: string; address: string | null } | null;
  const ics = buildIcs({
    uid: `${a.id}@rafaellilash`,
    title: `${svc?.name ?? "Atendimento"} — Rafaelli Lash`,
    start: a.starts_at,
    end: a.ends_at,
    location: loc ? `${loc.address ?? loc.neighborhood}, ${loc.city}` : "",
    details: "Venha sem maquiagem nos olhos e sem lentes de contato. Tolerância de 15 minutos.",
  });
  return new NextResponse(ics, {
    headers: { "Content-Type": "text/calendar; charset=utf-8", "Content-Disposition": `attachment; filename="agendamento.ics"` },
  });
}
