"use client";
import Link from "next/link";
import { useState, useTransition } from "react";
import { Loader2 } from "lucide-react";
import { completeProfile } from "@/app/actions/auth";
import { maskDate, maskPhone } from "@/lib/format";
import { Alert, Button, Checkbox, Field, Input } from "@/components/ui/kit";

/** Cadastro rápido (4 campos + consentimentos). */
export function ProfileForm({ defaultName = "", defaultWhatsapp = "", defaultBirthDate = "", onDone }: {
  defaultName?: string; defaultWhatsapp?: string; defaultBirthDate?: string; onDone: () => void;
}) {
  const [fullName, setFullName] = useState(defaultName);
  const [whatsapp, setWhatsapp] = useState(defaultWhatsapp);
  const [birthDate, setBirthDate] = useState(defaultBirthDate);
  const [lgpd, setLgpd] = useState(false);
  const [marketing, setMarketing] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const submit = () =>
    start(async () => {
      setError(null);
      const ref = typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("indicacao") ?? undefined : undefined;
      const r = await completeProfile({ fullName, whatsapp, birthDate, lgpd: lgpd as true, marketing, referral: ref });
      if (r.ok) onDone();
      else setError(r.error);
    });

  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); submit(); }}>
      <Field label="Nome completo" htmlFor="pf-name">
        <Input id="pf-name" autoComplete="name" required value={fullName} onChange={(e) => setFullName(e.target.value)} />
      </Field>
      <Field label="WhatsApp" htmlFor="pf-wa">
        <Input id="pf-wa" type="tel" inputMode="tel" autoComplete="tel-national" placeholder="(41) 99999-9999" required
               value={whatsapp} onChange={(e) => setWhatsapp(maskPhone(e.target.value))} />
      </Field>
      <Field label="Data de aniversário" htmlFor="pf-birth" hint="Para te mandar um mimo no seu mês 🎂">
        <Input id="pf-birth" inputMode="numeric" autoComplete="bday" placeholder="dd/mm/aaaa" required
               value={birthDate} onChange={(e) => setBirthDate(maskDate(e.target.value))} />
      </Field>
      <div className="space-y-1 rounded-xl bg-nude/50 p-3">
        <Checkbox required checked={lgpd} onChange={(e) => setLgpd(e.target.checked)}
          label={<>Li e aceito a <Link href="/privacidade" target="_blank" className="font-medium text-brand underline">política de privacidade</Link> e o uso dos meus dados para os atendimentos. *</>} />
        <Checkbox checked={marketing} onChange={(e) => setMarketing(e.target.checked)}
          label="Aceito receber lembretes e promoções por WhatsApp/e-mail." />
      </div>
      {error && <Alert tone="error">{error}</Alert>}
      <Button type="submit" size="lg" className="w-full" disabled={pending}>
        {pending && <Loader2 className="size-5 animate-spin" />} Salvar e continuar
      </Button>
    </form>
  );
}
