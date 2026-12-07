"use client";
import { useState, useTransition } from "react";
import { markMessage, saveTemplate } from "@/app/actions/admin";
import { Badge, Button, Card, Checkbox, Input, Textarea, buttonClass } from "@/components/ui/kit";
import { WhatsAppIcon } from "@/components/site/icons";

export function MessageRow({ id, title, client, when, body, href }: { id: string; title: string; client: string; when: string; body: string; href: string }) {
  const [done, setDone] = useState<string | null>(null);
  const [clicked, setClicked] = useState(false);
  const [pending, start] = useTransition();
  if (done) return <Card className="p-3 text-sm text-ink/50">{client}: {done}</Card>;
  const mark = (s: "sent" | "skipped") => start(async () => { const r = await markMessage(id, s); if (r.ok) setDone(s === "sent" ? "marcada como enviada ✓" : "ignorada"); });
  return (
    <Card className="p-4">
      <div className="mb-1 flex flex-wrap items-baseline justify-between gap-2">
        <p className="font-semibold">{client} <span className="font-normal text-ink/60">· {title}</span></p>
        <span className="text-xs text-ink/50">{when}</span>
      </div>
      <p className="mb-3 whitespace-pre-line text-sm text-ink/75">{body}</p>
      <div className="flex flex-wrap gap-2">
        <a href={href} target="_blank" rel="noopener" onClick={() => setClicked(true)} className={buttonClass("primary", "sm")}><WhatsAppIcon className="size-4" /> Enviar no WhatsApp</a>
        <Button size="sm" variant={clicked ? "primary" : "secondary"} disabled={pending} onClick={() => mark("sent")}>Marcar enviada</Button>
        <Button size="sm" variant="ghost" disabled={pending} onClick={() => mark("skipped")}>Ignorar</Button>
      </div>
    </Card>
  );
}

type T = { key: string; title: string; channels: string[]; is_marketing: boolean; subject: string | null; body: string; active: boolean };
export function TemplateEditor({ t }: { t: T }) {
  const [open, setOpen] = useState(false);
  const [body, setBody] = useState(t.body);
  const [subject, setSubject] = useState(t.subject ?? "");
  const [active, setActive] = useState(t.active);
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <Card className="p-4">
      <button className="flex w-full items-center justify-between gap-2 text-left" onClick={() => setOpen(!open)} aria-expanded={open}>
        <span className="font-semibold">{t.title}</span>
        <span className="flex gap-1">
          {t.channels.map((c) => <Badge key={c} className="border-nude-dark">{c === "email" ? "e-mail" : "WhatsApp"}</Badge>)}
          {t.is_marketing && <Badge className="border-gold/40 bg-gold/10">marketing</Badge>}
          {!active && <Badge className="border-red-200 text-red-800">desativado</Badge>}
        </span>
      </button>
      {open && (
        <div className="mt-3 space-y-2">
          {t.channels.includes("email") && <Input value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="Assunto do e-mail" aria-label="Assunto" />}
          <Textarea rows={6} value={body} onChange={(e) => setBody(e.target.value)} aria-label="Texto" />
          <Checkbox label="Ativo" checked={active} onChange={(e) => setActive(e.target.checked)} />
          <div className="flex items-center gap-3">
            <Button size="sm" disabled={pending} onClick={() => start(async () => { const r = await saveTemplate(t.key, { body, subject, active }); setMsg(r.ok ? "Salvo ✓" : r.error); })}>Salvar</Button>
            {msg && <span className="text-sm text-ink/70">{msg}</span>}
          </div>
        </div>
      )}
    </Card>
  );
}
