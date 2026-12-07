import Link from "next/link";
import { getSessionProfile } from "@/lib/auth";
import { getSettings, publicAssetUrl } from "@/lib/data";
import { buttonClass } from "@/components/ui/kit";
import { MobileMenu } from "./mobile-menu";
import { User } from "lucide-react";

export const NAV = [
  { href: "/servicos", label: "Serviços" },
  { href: "/clube", label: "Clube" },
  { href: "/cuidados", label: "Cuidados" },
];

export async function SiteHeader() {
  const [s, profile] = await Promise.all([getSettings(), getSessionProfile()]);
  const logo = publicAssetUrl(s.logo_path);
  const accountHref = profile?.role === "admin" ? "/admin" : "/minha-conta";
  return (
    <header className="sticky top-0 z-40 border-b border-nude-dark/60 bg-cream/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4">
        <Link href="/" className="flex min-w-0 items-center gap-2" aria-label={`${s.studio_name} — início`}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={logo ?? "/icons/icon.svg"} alt="" className="size-9 rounded-full" />
          <span className="truncate font-display text-xl font-semibold leading-none text-ink">
            Rafaelli Ribeiro <span className="hidden text-gold sm:inline">Lash Designer</span>
          </span>
        </Link>
        <nav className="hidden items-center gap-1 md:flex" aria-label="Principal">
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} className="rounded-full px-4 py-2 text-sm font-medium text-ink/80 hover:bg-nude">
              {n.label}
            </Link>
          ))}
          <Link href={profile ? accountHref : "/entrar"} className="rounded-full px-4 py-2 text-sm font-medium text-ink/80 hover:bg-nude">
            {profile ? (profile.role === "admin" ? "Painel" : "Minha conta") : "Entrar"}
          </Link>
          <Link href="/agendar" className={buttonClass("primary", "sm", "ml-2 px-5")}>Agendar agora</Link>
        </nav>
        <div className="flex items-center gap-1 md:hidden">
          <Link href={profile ? accountHref : "/entrar"} className="grid size-11 place-items-center rounded-full hover:bg-nude" aria-label={profile ? "Minha conta" : "Entrar"}>
            <User className="size-5" />
          </Link>
          <MobileMenu items={NAV} />
        </div>
      </div>
    </header>
  );
}
