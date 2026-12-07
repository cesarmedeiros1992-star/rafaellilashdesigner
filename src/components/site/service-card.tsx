import Link from "next/link";
import { Clock } from "lucide-react";
import type { Service } from "@/lib/types";
import { brl, minutesLabel } from "@/lib/format";
import { publicAssetUrl } from "@/lib/data";

export function ServiceCard({ s }: { s: Service }) {
  const photo = publicAssetUrl(s.photo_path);
  const minTier = s.service_price_tiers?.length ? Math.min(...s.service_price_tiers.map((t) => t.price_cents)) : null;
  return (
    <Link href={`/agendar?servico=${s.id}`} className="group flex flex-col overflow-hidden rounded-2xl border border-nude-dark/70 bg-white transition-shadow hover:shadow-md">
      <div className="relative aspect-[4/3] bg-gradient-to-br from-nude to-nude-dark">
        {photo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={photo} alt={s.name} loading="lazy" className="size-full object-cover" />
        ) : (
          <div className="grid size-full place-items-center font-display text-3xl text-rose-deep/40">{s.name.split(" ")[0]}</div>
        )}
      </div>
      <div className="flex flex-1 flex-col p-4">
        <p className="text-xs font-medium uppercase tracking-wider text-gold">{s.service_categories?.name}</p>
        <h3 className="mt-1 text-xl font-semibold leading-tight">{s.name}</h3>
        <p className="mt-1 line-clamp-2 flex-1 text-sm text-ink/70">{s.description}</p>
        <div className="mt-3 flex items-center justify-between text-sm">
          <span className="inline-flex items-center gap-1 text-ink/60"><Clock className="size-4" /> {minutesLabel(s.duration_min)}</span>
          <span className="font-semibold">{minTier ? <>a partir de {brl(minTier)}</> : brl(s.price_cents)}</span>
        </div>
      </div>
    </Link>
  );
}
