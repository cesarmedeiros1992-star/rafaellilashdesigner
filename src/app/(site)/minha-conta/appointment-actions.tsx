"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Check, Loader2 } from "lucide-react";
import { cancelMyAppointment, confirmPresence } from "@/app/actions/booking";
import { Alert, Button, Textarea, buttonClass } from "@/components/ui/kit";
import { waLink } from "@/lib/whatsapp";

export function AppointmentActions({ id, withinPolicy, confirmed, presenceConfirmed, isSubscription, hasPaidDeposit, cancelHours, whatsapp }: {
  id: string; withinPolicy: boolean; confirmed: boolean; presenceConfirmed: boolean; isSubscription: boolean;
  hasPaidDeposit: boolean; cancelHours: number; whatsapp: string | null;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [msg, setMsg] = useState<{ tone: "error" | "success"; text: string } | null>(null);
  const [pending, start] = useTransition();

  const doCancel = () => start(async () => {
    const r = await cancelMyAppointment(id, reason);
    if (!r.ok) return setMsg({ tone: "error", text: r.error });
    setOpen(false);
    router.refresh();
  });
  const doPresence = () => start(async () => {
    const r = await confirmPresence(id);
    setMsg(r.ok ? { tone: "success", text: "Presença confirmada. Até lá!" } : { tone: "error", text: r.error });
    router.refresh();
  });

  return (
    <>
      {confirmed && !presenceConfirmed && (
        <Button size="sm" onClick={doPresence} disabled={pending}><Check className="size-4" /> Confirmar presença</Button>
      )}
      {withinPolicy ? (
        <Link href={`/minha-conta/reagendar/${id}`} className={buttonClass("secondary", "sm")}>Reagendar</Link>
      ) : (
        <a href={waLink(whatsapp, "Oi! Preciso falar sobre meu horário.")} target="_blank" rel="noopener" className={buttonClass("secondary", "sm")}>Reagendar pelo WhatsApp</a>
      )}
      <Button size="sm" variant="danger" onClick={() => setOpen((v) => !v)}>Cancelar</Button>
      {open && (
        <div className="w-full space-y-2 rounded-xl border border-red-200 bg-red-50/50 p-3">
          {!withinPolicy && (
            <Alert tone="warning">
              Faltam menos de {cancelHours}h para o horário: pela política, {isSubscription ? "a sessão do plano será consumida" : hasPaidDeposit ? "o sinal não será devolvido" : "o cancelamento conta como tardio"}.
            </Alert>
          )}
          <Textarea rows={2} placeholder="Motivo (opcional)" value={reason} onChange={(e) => setReason(e.target.value)} />
          <div className="flex gap-2">
            <Button size="sm" variant="danger" onClick={doCancel} disabled={pending}>
              {pending && <Loader2 className="size-4 animate-spin" />} Confirmar cancelamento
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setOpen(false)}>Voltar</Button>
          </div>
        </div>
      )}
      {msg && <Alert tone={msg.tone} className="w-full">{msg.text}</Alert>}
    </>
  );
}
