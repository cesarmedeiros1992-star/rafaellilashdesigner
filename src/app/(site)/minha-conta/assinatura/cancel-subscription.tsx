"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Loader2 } from "lucide-react";
import { cancelMySubscription } from "@/app/actions/club";
import { Alert, Button, Field, Textarea } from "@/components/ui/kit";
import { fmtIsoDate } from "@/lib/format";

/** Cancelamento pela própria cliente: sem multa, vale até o fim do mês pago. */
export function CancelSubscription({ awaiting, paidUntil }: { awaiting: boolean; paidUntil: string | null }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  if (!open) {
    return <Button variant="secondary" onClick={() => setOpen(true)}>{awaiting ? "Desistir desta assinatura" : "Cancelar assinatura"}</Button>;
  }
  return (
    <div className="space-y-3 rounded-2xl border border-nude-dark bg-white p-4">
      <p className="text-sm">
        {awaiting
          ? "A cobrança em aberto será cancelada."
          : <>Sem multa. A cobrança automática para agora e suas sessões continuam valendo{paidUntil ? <> até <strong>{fmtIsoDate(paidUntil)}</strong></> : null}.</>}
      </p>
      <Field label="Quer contar o motivo? (opcional)" htmlFor="reason">
        <Textarea id="reason" rows={2} value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} />
      </Field>
      {error && <Alert tone="error">{error}</Alert>}
      <div className="flex flex-wrap gap-2">
        <Button variant="danger" disabled={pending} onClick={() => start(async () => {
          const r = await cancelMySubscription(reason);
          if (!r.ok) return setError(r.error);
          setOpen(false); router.refresh();
        })}>{pending && <Loader2 className="size-4 animate-spin" />} Confirmar cancelamento</Button>
        <Button variant="ghost" onClick={() => setOpen(false)} disabled={pending}>Voltar</Button>
      </div>
    </div>
  );
}
