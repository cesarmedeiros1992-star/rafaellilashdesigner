"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { registerSubscriptionPayment } from "@/app/actions/admin";
import { Button, Select } from "@/components/ui/kit";

export function RegisterPayment({ chargeId, label, overdue }: { chargeId: string; label: string; overdue: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [method, setMethod] = useState("pix");
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  if (msg) return <span className="text-xs text-emerald-700">{msg}</span>;
  if (!open) return <Button size="sm" variant={overdue ? "primary" : "secondary"} onClick={() => setOpen(true)}>{overdue ? "Em atraso: " : ""}{label}</Button>;
  return (
    <span className="flex items-center gap-1">
      <Select className="!min-h-9 w-auto text-sm" value={method} onChange={(e) => setMethod(e.target.value)} aria-label="Forma">
        <option value="pix">Pix</option><option value="cash">Dinheiro</option><option value="debit">Débito</option><option value="credit">Crédito</option>
      </Select>
      <Button size="sm" disabled={pending} onClick={() => start(async () => {
        const r = await registerSubscriptionPayment(chargeId, method);
        setMsg(r.ok ? r.message ?? "Registrado" : r.error); router.refresh();
      })}>Registrar pago</Button>
    </span>
  );
}
