"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { cancelSubscriptionAdmin } from "@/app/actions/club";
import { Button } from "@/components/ui/kit";

/** ADM cancela a assinatura: para a cobrança no Asaas; se ativa, vale até o fim do mês pago. */
export function CancelSubscriptionButton({ id, name }: { id: string; name: string }) {
  const router = useRouter();
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  if (msg) return <span className="text-xs text-ink/70">{msg}</span>;
  return (
    <Button size="sm" variant="danger" disabled={pending} onClick={() => {
      if (!confirm(`Cancelar a assinatura de ${name}? A cobrança automática para agora (sem multa).`)) return;
      start(async () => {
        const r = await cancelSubscriptionAdmin(id);
        setMsg(r.ok ? (r.data?.status === "scheduled" ? "Cancelamento agendado" : "Cancelada") : r.error);
        router.refresh();
      });
    }}>Cancelar</Button>
  );
}
