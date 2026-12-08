"use client";
import { useState, useTransition } from "react";
import { Loader2, UserPlus } from "lucide-react";
import { createClientAdmin, type NewClient } from "@/app/actions/admin";
import { Alert, Button, Field, Input, Textarea } from "@/components/ui/kit";
import { maskDate, maskPhone } from "@/lib/format";

/** Cadastro rápido de cliente pela ADM (usado em Clientes → Nova cliente e na Agenda). */
export function NewClientForm({ onCreated, compact = false, initialName = "" }: {
  onCreated: (c: NewClient) => void; compact?: boolean; initialName?: string;
}) {
  const [v, setV] = useState({ full_name: initialName, whatsapp: "", email: "", birth_date: "", admin_notes: "" });
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const id = (k: string) => `nc-${k}${compact ? "-c" : ""}`;

  function submit() {
    setError(null);
    start(async () => {
      const r = await createClientAdmin(v);
      if (r.ok && r.data) onCreated(r.data); else if (!r.ok) setError(r.error);
    });
  }

  return (
    // div (não form): este formulário também aparece dentro do formulário de agendamento
    <div className="space-y-3" onKeyDown={(e) => { if (e.key === "Enter" && (e.target as HTMLElement).tagName === "INPUT") { e.preventDefault(); submit(); } }}>
      <Field label="Nome completo" htmlFor={id("name")}>
        <Input id={id("name")} autoComplete="off" value={v.full_name} onChange={(e) => setV({ ...v, full_name: e.target.value })} autoFocus />
      </Field>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="WhatsApp" htmlFor={id("wa")}>
          <Input id={id("wa")} inputMode="tel" placeholder="(41) 99999-9999" value={v.whatsapp} onChange={(e) => setV({ ...v, whatsapp: maskPhone(e.target.value) })} />
        </Field>
        <Field label="Nascimento (opcional)" htmlFor={id("birth")}>
          <Input id={id("birth")} inputMode="numeric" placeholder="dd/mm/aaaa" value={v.birth_date} onChange={(e) => setV({ ...v, birth_date: maskDate(e.target.value) })} />
        </Field>
      </div>
      <Field label="E-mail (opcional)" htmlFor={id("email")} hint="Com e-mail, ela consegue entrar no site e ver os agendamentos. Dá para adicionar depois na ficha.">
        <Input id={id("email")} type="email" inputMode="email" autoComplete="off" value={v.email} onChange={(e) => setV({ ...v, email: e.target.value })} />
      </Field>
      {!compact && (
        <Field label="Observações internas (opcional)" htmlFor={id("notes")}>
          <Textarea id={id("notes")} rows={2} value={v.admin_notes} onChange={(e) => setV({ ...v, admin_notes: e.target.value })} />
        </Field>
      )}
      <p className="text-xs text-ink/60">
        A política de privacidade e a ficha de saúde são aceitas pela própria cliente no primeiro acesso ao site (exigência da LGPD).
      </p>
      {error && <Alert tone="error">{error}</Alert>}
      <Button type="button" onClick={submit} disabled={pending} className={compact ? "w-full" : ""}>
        {pending ? <Loader2 className="size-4 animate-spin" /> : <UserPlus className="size-4" />} Cadastrar cliente
      </Button>
    </div>
  );
}
