import Link from "next/link";
import { getLocations, getSettings } from "@/lib/data";
import { fmtPhone } from "@/lib/format";
import { waLink } from "@/lib/whatsapp";
import { InstagramIcon, WhatsAppIcon } from "./icons";
import { MapPin } from "lucide-react";

export async function SiteFooter() {
  const [s, locations] = await Promise.all([getSettings(), getLocations()]);
  return (
    <footer className="mt-20 border-t border-nude-dark/60 bg-nude/50">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 sm:grid-cols-3">
        <div>
          <p className="font-display text-2xl font-semibold">{s.studio_name}</p>
          <p className="mt-2 text-sm text-ink/70">{s.tagline}</p>
          <div className="mt-4 flex gap-2">
            {s.instagram && (
              <a href={`https://instagram.com/${s.instagram}`} target="_blank" rel="noopener" className="inline-flex min-h-11 items-center gap-2 rounded-full bg-white px-4 text-sm">
                <InstagramIcon /> @{s.instagram}
              </a>
            )}
          </div>
        </div>
        <div>
          <p className="mb-3 text-xs font-semibold uppercase tracking-[0.2em] text-gold">Onde estamos</p>
          <ul className="space-y-3 text-sm">
            {locations.map((l) => (
              <li key={l.id}>
                <a href={l.maps_url ?? "#"} target="_blank" rel="noopener" className="flex gap-2 hover:text-brand">
                  <MapPin className="mt-0.5 size-4 shrink-0 text-brand" />
                  <span><strong className="font-medium">{l.neighborhood}</strong> — {l.city}/{l.state}</span>
                </a>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <p className="mb-3 text-xs font-semibold uppercase tracking-[0.2em] text-gold">Contato</p>
          <a href={waLink(s.whatsapp)} target="_blank" rel="noopener" className="flex items-center gap-2 text-sm hover:text-brand">
            <WhatsAppIcon className="size-4" /> {fmtPhone(s.whatsapp)}
          </a>
          <ul className="mt-4 space-y-1 text-sm text-ink/70">
            <li><Link href="/cuidados" className="hover:text-brand">Cuidados pós-aplicação</Link></li>
            <li><Link href="/privacidade" className="hover:text-brand">Política de privacidade</Link></li>
          </ul>
        </div>
      </div>
      <p className="pb-24 text-center text-xs text-ink/50 md:pb-8">© {new Date().getFullYear()} {s.studio_name}</p>
    </footer>
  );
}
