"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import clsx from "clsx";

const TABS = [
  { href: "/minha-conta", label: "Agendamentos" },
  { href: "/minha-conta/historico", label: "Histórico" },
  { href: "/minha-conta/assinatura", label: "Assinatura" },
  { href: "/minha-conta/dados", label: "Meus dados" },
];

export function AccountTabs() {
  const path = usePathname();
  return (
    <nav className="-mx-4 flex gap-1 overflow-x-auto px-4" aria-label="Minha conta">
      {TABS.map((t) => (
        <Link key={t.href} href={t.href} aria-current={path === t.href ? "page" : undefined}
          className={clsx("shrink-0 rounded-full px-4 py-2.5 text-sm font-medium",
            path === t.href ? "bg-ink text-white" : "bg-white text-ink/70 hover:bg-nude")}>
          {t.label}
        </Link>
      ))}
    </nav>
  );
}
