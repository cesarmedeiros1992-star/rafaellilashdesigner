import type { Metadata } from "next";
import { getLocations, getServices, getSettings } from "@/lib/data";
import { BookingWizard } from "./booking-wizard";

export const metadata: Metadata = { title: "Agendar" };

export default async function AgendarPage({ searchParams }: { searchParams: Promise<{ servico?: string; local?: string }> }) {
  const [{ servico, local }, locations, services, s] = await Promise.all([searchParams, getLocations(), getServices(), getSettings()]);
  return (
    <div className="mx-auto max-w-2xl px-4 py-8">
      <BookingWizard
        locations={locations.map((l) => ({ id: l.id, name: l.name, neighborhood: l.neighborhood, city: l.city }))}
        services={services.map((sv) => ({
          id: sv.id, name: sv.name, kind: sv.kind, category: sv.service_categories?.name ?? "", price_cents: sv.price_cents,
          duration_min: sv.duration_min, description: sv.description,
          locations: (sv.service_locations ?? []).map((x) => x.location_id),
          minTier: sv.service_price_tiers?.length ? Math.min(...sv.service_price_tiers.map((t) => t.price_cents)) : null,
        }))}
        initialLocation={locations.some((l) => l.id === local) ? local! : locations.length === 1 ? locations[0].id : null}
        initialService={services.some((x) => x.id === servico) ? servico! : null}
        pixKey={s.pix_key}
        pixHolder={s.pix_holder_name}
        whatsapp={s.whatsapp}
      />
    </div>
  );
}
