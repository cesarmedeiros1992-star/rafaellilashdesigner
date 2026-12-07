"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Loader2 } from "lucide-react";
import { rescheduleMyAppointment } from "@/app/actions/booking";
import { SlotPicker } from "@/components/site/slot-picker";
import { Alert, Button } from "@/components/ui/kit";

export function RescheduleClient({ id, locationId, serviceId }: { id: string; locationId: string; serviceId: string }) {
  const router = useRouter();
  const [startsAt, setStartsAt] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const save = () => start(async () => {
    if (!startsAt) return;
    const r = await rescheduleMyAppointment(id, startsAt);
    if (r.ok) { router.push("/minha-conta"); router.refresh(); } else setError(r.error);
  });
  return (
    <div className="space-y-5">
      <SlotPicker locationId={locationId} serviceId={serviceId} ignoreAppointment={id} value={startsAt} onChange={setStartsAt} />
      {error && <Alert tone="error">{error}</Alert>}
      <Button size="lg" className="w-full" disabled={!startsAt || pending} onClick={save}>
        {pending && <Loader2 className="size-5 animate-spin" />} Confirmar novo horário
      </Button>
      <p className="text-center text-xs text-ink/60">Reagendamentos de clientes avulsas voltam para aprovação.</p>
    </div>
  );
}
