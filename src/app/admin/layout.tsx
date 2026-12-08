import type { Metadata } from "next";
import Link from "next/link";
import { Menu } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { AdminBottomNav, AdminSidebar } from "@/components/admin/nav";
import { ADMIN_NAV } from "@/components/admin/nav-items";

export const metadata: Metadata = { title: { default: "Painel", template: "%s · Painel" }, robots: { index: false } };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const me = await requireAdmin();
  const supabase = await createClient();
  const [{ count: pending }, { count: messages }] = await Promise.all([
    supabase.from("appointments").select("id", { count: "exact", head: true }).eq("status", "pending").gt("starts_at", new Date().toISOString()),
    supabase.from("notifications_outbox").select("id", { count: "exact", head: true }).eq("status", "awaiting_click").lte("scheduled_for", new Date().toISOString()),
  ]);
  const badges = { "/admin": pending ?? 0, "/admin/mensagens": messages ?? 0 };
  return (
    <div className="min-h-dvh bg-[#faf6f3] lg:grid lg:grid-cols-[240px_1fr]">
      <aside className="sticky top-0 hidden h-dvh flex-col border-r border-nude-dark/70 bg-white p-4 lg:flex">
        <Link href="/admin" className="mb-6 px-2 font-display text-2xl font-semibold leading-tight">Rafaelli <span className="text-gold">Lash</span></Link>
        <AdminSidebar badges={badges} />
        <div className="mt-auto space-y-1 px-2 text-xs text-ink/50">
          <p className="truncate">{me.email}</p>
          <Link href="/" className="block hover:text-brand">Ver site</Link>
          <form action="/auth/sair" method="post"><button className="hover:text-brand">Sair</button></form>
        </div>
      </aside>
      <div className="min-w-0 pb-24 lg:pb-8">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-nude-dark/70 bg-white/95 px-4 backdrop-blur lg:hidden">
          <Link href="/admin" className="font-display text-xl font-semibold">Rafaelli <span className="text-gold">Lash</span></Link>
          <details className="relative">
            <summary className="grid size-11 cursor-pointer list-none place-items-center rounded-full hover:bg-nude" aria-label="Mais opções"><Menu className="size-6" /></summary>
            <div className="absolute right-0 mt-1 w-56 rounded-2xl border border-nude-dark bg-white p-2 shadow-lg">
              {ADMIN_NAV.map((n) => <Link key={n.href} href={n.href} className="flex min-h-11 items-center gap-2 rounded-xl px-3 text-sm hover:bg-nude"><n.icon className="size-4" />{n.label}</Link>)}
              <Link href="/" className="flex min-h-11 items-center rounded-xl px-3 text-sm hover:bg-nude">Ver site</Link>
              <form action="/auth/sair" method="post"><button className="flex min-h-11 w-full items-center rounded-xl px-3 text-sm hover:bg-nude">Sair</button></form>
            </div>
          </details>
        </header>
        <main className="mx-auto max-w-6xl px-4 py-6">{children}</main>
      </div>
      <AdminBottomNav badges={badges} />
    </div>
  );
}
