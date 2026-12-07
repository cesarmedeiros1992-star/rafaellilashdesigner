import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Badge, Card, Empty } from "@/components/ui/kit";
import { APPOINTMENT_STATUS } from "@/lib/status";
import { brl, fmtDate } from "@/lib/format";

export default async function HistoricoPage() {
  const profile = await requireProfile();
  const supabase = await createClient();
  const { data } = await supabase.from("appointments")
    .select("id, starts_at, status, price_cents, discount_cents, subscription_id, services(name), locations(neighborhood), appointment_photos(id, storage_path, kind)")
    .eq("client_id", profile.id).or(`status.in.(done,cancelled,no_show),ends_at.lt.${new Date().toISOString()}`)
    .order("starts_at", { ascending: false }).limit(50);
  const rows = data ?? [];
  // Fotos ficam em bucket privado: URLs assinadas válidas por 1 hora
  const paths = rows.flatMap((r) => (r.appointment_photos ?? []).map((p) => p.storage_path));
  const signed = paths.length ? (await supabase.storage.from("client-photos").createSignedUrls(paths, 3600)).data ?? [] : [];
  const urlOf = new Map(signed.map((s) => [s.path, s.signedUrl]));

  if (!rows.length) return <Empty>Seu histórico aparece aqui depois do primeiro atendimento.</Empty>;
  return (
    <div className="space-y-3">
      {rows.map((a) => {
        const st = APPOINTMENT_STATUS[a.status];
        const svc = a.services as unknown as { name: string };
        const loc = a.locations as unknown as { neighborhood: string };
        return (
          <Card key={a.id} className="p-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="font-semibold">{svc?.name}</p>
                <p className="text-sm text-ink/60">{fmtDate(a.starts_at)} · {loc?.neighborhood}</p>
              </div>
              <div className="text-right">
                <Badge className={st.className}>{st.label}</Badge>
                <p className="mt-1 text-sm">{a.subscription_id ? "Plano" : brl(a.price_cents - a.discount_cents)}</p>
              </div>
            </div>
            {(a.appointment_photos ?? []).length > 0 && (
              <div className="mt-3 grid grid-cols-3 gap-2">
                {a.appointment_photos!.map((p) => urlOf.get(p.storage_path) && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img key={p.id} src={urlOf.get(p.storage_path)!} alt={p.kind === "before" ? "Antes" : "Depois"} className="aspect-square rounded-xl object-cover" />
                ))}
              </div>
            )}
          </Card>
        );
      })}
    </div>
  );
}
