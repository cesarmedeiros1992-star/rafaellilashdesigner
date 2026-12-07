import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { Badge, ButtonLink, Card } from "@/components/ui/kit";
import { brl, minutesLabel } from "@/lib/format";

export const metadata = { title: "Serviços" };

export default async function ServicosAdminPage() {
  const supabase = await createClient();
  const { data: services } = await supabase.from("services")
    .select("id, name, kind, price_cents, duration_min, active, plan_eligible, service_categories(name), service_price_tiers(max_days, price_cents)")
    .order("sort_order");
  return (
    <div>
      <div className="mb-4 flex items-center justify-between">
        <h1 className="text-3xl font-semibold">Serviços</h1>
        <ButtonLink href="/admin/servicos/novo" size="sm">Novo serviço</ButtonLink>
      </div>
      <Card className="divide-y divide-nude-dark/50 p-0">
        {(services ?? []).map((s) => {
          const tiers = (s.service_price_tiers as { max_days: number; price_cents: number }[]).sort((a, b) => a.max_days - b.max_days);
          return (
            <Link key={s.id} href={`/admin/servicos/${s.id}`} className={`flex items-center gap-3 px-4 py-3 hover:bg-nude/40 ${s.active ? "" : "opacity-50"}`}>
              <div className="min-w-0 flex-1">
                <p className="font-medium">{s.name}</p>
                <p className="text-xs text-ink/60">
                  {(s.service_categories as unknown as { name: string } | null)?.name ?? "Sem categoria"} · {minutesLabel(s.duration_min)}
                  {tiers.length > 0 && ` · ${tiers.map((t) => `até ${t.max_days}d ${brl(t.price_cents)}`).join(" · ")}`}
                </p>
              </div>
              {s.plan_eligible && <Badge className="border-gold/40 bg-gold/10 text-ink">no plano</Badge>}
              {!s.active && <Badge className="border-nude-dark">inativo</Badge>}
              <p className="w-24 text-right font-semibold">{brl(s.price_cents)}</p>
            </Link>
          );
        })}
      </Card>
    </div>
  );
}
