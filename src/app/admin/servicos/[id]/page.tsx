import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ServiceForm, type ServiceFormValue } from "./service-form";

export default async function ServicoEditPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const [{ data: categories }, { data: locations }] = await Promise.all([
    supabase.from("service_categories").select("id, name").order("sort_order"),
    supabase.from("locations").select("id, name, neighborhood").order("sort_order"),
  ]);
  let value: ServiceFormValue | null = null;
  if (id !== "novo") {
    const { data: s } = await supabase.from("services").select("*, service_locations(location_id), service_price_tiers(max_days, price_cents)").eq("id", id).maybeSingle();
    if (!s) notFound();
    value = s as ServiceFormValue;
  }
  return (
    <div className="max-w-2xl">
      <h1 className="mb-4 text-3xl font-semibold">{value ? "Editar serviço" : "Novo serviço"}</h1>
      <ServiceForm value={value} categories={categories ?? []} locations={locations ?? []} />
    </div>
  );
}
