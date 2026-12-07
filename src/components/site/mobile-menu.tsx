"use client";
import Link from "next/link";
import { useState } from "react";
import { Menu, X } from "lucide-react";
import { buttonClass } from "@/components/ui/kit";

export function MobileMenu({ items }: { items: { href: string; label: string }[] }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button className="grid size-11 place-items-center rounded-full hover:bg-nude" aria-label="Abrir menu" aria-expanded={open} onClick={() => setOpen(true)}>
        <Menu className="size-6" />
      </button>
      {open && (
        <div className="fixed inset-0 z-50 bg-ink/40" onClick={() => setOpen(false)}>
          <nav className="absolute right-0 top-0 flex h-full w-72 flex-col gap-1 bg-cream p-5 shadow-xl" onClick={(e) => e.stopPropagation()} aria-label="Menu">
            <button className="mb-4 grid size-11 place-items-center self-end rounded-full hover:bg-nude" aria-label="Fechar menu" onClick={() => setOpen(false)}>
              <X className="size-6" />
            </button>
            {items.map((n) => (
              <Link key={n.href} href={n.href} onClick={() => setOpen(false)} className="rounded-xl px-4 py-3 text-lg font-medium hover:bg-nude">
                {n.label}
              </Link>
            ))}
            <Link href="/agendar" onClick={() => setOpen(false)} className={buttonClass("primary", "lg", "mt-4")}>Agendar agora</Link>
          </nav>
        </div>
      )}
    </>
  );
}
