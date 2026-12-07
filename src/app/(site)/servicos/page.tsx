import type { Metadata } from "next";
import { getServices } from "@/lib/data";
import { PageTitle } from "@/components/ui/kit";
import { ServiceCard } from "@/components/site/service-card";
import { brl } from "@/lib/format";

export const metadata: Metadata = { title: "Serviços" };

export default async function ServicosPage() {
  const services = await getServices();
  const groups = new Map<string, typeof services>();
  for (const s of services) {
    const k = s.service_categories?.name ?? "Outros";
    groups.set(k, [...(groups.get(k) ?? []), s]);
  }
  const maintenance = services.find((s) => s.kind === "maintenance");
  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <PageTitle eyebrow="Catálogo" title="Serviços" subtitle="Toque em um serviço para ver os horários disponíveis." />
      {[...groups.entries()].map(([cat, list]) => (
        <section key={cat} className="mb-10">
          <h2 className="mb-4 text-2xl font-semibold">{cat}</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{list.map((s) => <ServiceCard key={s.id} s={s} />)}</div>
          {cat === maintenance?.service_categories?.name && maintenance?.service_price_tiers?.length ? (
            <p className="mt-3 text-sm text-ink/70">
              Valor da manutenção:{" "}
              {[...maintenance.service_price_tiers].sort((a, b) => a.max_days - b.max_days)
                .map((t) => `até ${t.max_days} dias ${brl(t.price_cents)}`).join(" · ")} · depois disso {brl(maintenance.price_cents)}.
            </p>
          ) : null}
        </section>
      ))}
    </div>
  );
}
