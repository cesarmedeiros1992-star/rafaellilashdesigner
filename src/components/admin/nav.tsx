"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import clsx from "clsx";
import { CalendarDays, Crown, LayoutDashboard, MessageCircle, Scissors, ScrollText, Settings, Users, Wallet } from "lucide-react";

export const ADMIN_NAV = [
  { href: "/admin", label: "Início", icon: LayoutDashboard, mobile: true },
  { href: "/admin/agenda", label: "Agenda", icon: CalendarDays, mobile: true },
  { href: "/admin/clientes", label: "Clientes", icon: Users, mobile: true },
  { href: "/admin/assinantes", label: "Assinantes", icon: Crown },
  { href: "/admin/financeiro", label: "Financeiro", icon: Wallet, mobile: true },
  { href: "/admin/mensagens", label: "Mensagens", icon: MessageCircle, mobile: true },
  { href: "/admin/servicos", label: "Serviços", icon: Scissors },
  { href: "/admin/configuracoes", label: "Configurações", icon: Settings },
  { href: "/admin/auditoria", label: "Auditoria", icon: ScrollText },
];

const isActive = (path: string, href: string) => (href === "/admin" ? path === "/admin" : path.startsWith(href));

export function AdminSidebar({ badges }: { badges: Record<string, number> }) {
  const path = usePathname();
  return (
    <nav className="flex flex-col gap-1" aria-label="Painel">
      {ADMIN_NAV.map((n) => (
        <Link key={n.href} href={n.href} aria-current={isActive(path, n.href) ? "page" : undefined}
          className={clsx("flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium",
            isActive(path, n.href) ? "bg-ink text-white" : "text-ink/75 hover:bg-nude")}>
          <n.icon className="size-5" /> <span className="flex-1">{n.label}</span>
          {badges[n.href] ? <span className="rounded-full bg-brand px-2 text-xs text-white">{badges[n.href]}</span> : null}
        </Link>
      ))}
    </nav>
  );
}

export function AdminBottomNav({ badges }: { badges: Record<string, number> }) {
  const path = usePathname();
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-nude-dark bg-white pb-[env(safe-area-inset-bottom)] lg:hidden" aria-label="Painel">
      {ADMIN_NAV.filter((n) => n.mobile).map((n) => (
        <Link key={n.href} href={n.href} aria-current={isActive(path, n.href) ? "page" : undefined}
          className={clsx("relative flex min-h-16 flex-col items-center justify-center gap-0.5 text-[11px] font-medium",
            isActive(path, n.href) ? "text-brand" : "text-ink/60")}>
          <n.icon className="size-6" />
          {n.label}
          {badges[n.href] ? <span className="absolute right-[22%] top-2 rounded-full bg-brand px-1.5 text-[10px] text-white">{badges[n.href]}</span> : null}
        </Link>
      ))}
    </nav>
  );
}
