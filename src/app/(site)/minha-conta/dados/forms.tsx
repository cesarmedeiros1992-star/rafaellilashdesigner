"use client";
import { useState, useTransition } from "react";
import { Loader2 } from "lucide-react";
import { deleteMyAccount, updateMyData } from "@/app/actions/account";
import { Alert, Button, Checkbox, Field, Input } from "@/components/ui/kit";
import { maskDate, maskPhone } from "@/lib/format";

export function MyDataForm({ initial, email }: { initial: { fullName: string; whatsapp: string; birthDate: string; marketing: boolean }; email: string }) {
  const [v, setV] = useState(initial);
  const [msg, setMsg] = useState<{ tone: "error" | "success"; text: string } | null>(null);
  const [pending, start] = useTransition();
  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); start(async () => {
      const r = await updateMyData(v);
      setMsg(r.ok ? { tone: "success", text: r.message ?? "Salvo." } : { tone: "error", text: r.error });
    }); }}>
      <Field label="E-mail" htmlFor="d-email" hint="Para trocar o e-mail, fale com o studio."><Input id="d-email" value={email} disabled /></Field>
      <Field label="Nome completo" htmlFor="d-name"><Input id="d-name" value={v.fullName} onChange={(e) => setV({ ...v, fullName: e.target.value })} /></Field>
      <Field label="WhatsApp" htmlFor="d-wa"><Input id="d-wa" type="tel" inputMode="tel" value={v.whatsapp} onChange={(e) => setV({ ...v, whatsapp: maskPhone(e.target.value) })} /></Field>
      <Field label="Aniversário" htmlFor="d-birth"><Input id="d-birth" inputMode="numeric" value={v.birthDate} onChange={(e) => setV({ ...v, birthDate: maskDate(e.target.value) })} /></Field>
      <Checkbox checked={v.marketing} onChange={(e) => setV({ ...v, marketing: e.target.checked })} label="Aceito receber lembretes e promoções por WhatsApp/e-mail." />
      {msg && <Alert tone={msg.tone}>{msg.text}</Alert>}
      <Button type="submit" disabled={pending}>{pending && <Loader2 className="size-4 animate-spin" />} Salvar</Button>
    </form>
  );
}

export function DeleteAccount() {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  if (!open) return <button className="mt-2 block min-h-11 text-sm font-medium text-red-700" onClick={() => setOpen(true)}>Excluir minha conta</button>;
  return (
    <div className="mt-3 space-y-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm">
      <p>Seus dados pessoais, ficha e fotos serão apagados e seus horários futuros cancelados. Registros financeiros ficam anonimizados por exigência fiscal. <strong>Essa ação não pode ser desfeita.</strong></p>
      <Input placeholder='Digite EXCLUIR' value={text} onChange={(e) => setText(e.target.value)} />
      {error && <Alert tone="error">{error}</Alert>}
      <div className="flex gap-2">
        <Button variant="danger" size="sm" disabled={pending} onClick={() => start(async () => { const r = await deleteMyAccount(text); if (r && !r.ok) setError(r.error); })}>
          {pending && <Loader2 className="size-4 animate-spin" />} Excluir definitivamente
        </Button>
        <Button variant="ghost" size="sm" onClick={() => setOpen(false)}>Cancelar</Button>
      </div>
    </div>
  );
}
