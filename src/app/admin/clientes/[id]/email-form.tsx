"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { setClientEmail } from "@/app/actions/admin";
import { Button, Input } from "@/components/ui/kit";

/** Adicionar o e-mail de acesso a uma cliente cadastrada sem e-mail. */
export function ClientEmailForm({ id }: { id: string }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  return (
    <form className="space-y-2" onSubmit={(e) => { e.preventDefault(); start(async () => {
      const r = await setClientEmail(id, email);
      setMsg({ ok: r.ok, text: r.ok ? r.message ?? "Salvo" : r.error }); if (r.ok) router.refresh();
    }); }}>
      <div className="flex gap-2">
        <Input type="email" required placeholder="email@da-cliente.com" value={email} onChange={(e) => setEmail(e.target.value)} className="!min-h-10" aria-label="E-mail da cliente" />
        <Button size="sm" disabled={pending}>Salvar</Button>
      </div>
      {msg && <p className={`text-sm ${msg.ok ? "text-emerald-700" : "text-red-700"}`}>{msg.text}</p>}
    </form>
  );
}
