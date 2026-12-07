"use client";
import { useState, useTransition } from "react";
import { X } from "lucide-react";
import { updateClientAdmin } from "@/app/actions/admin";
import { Alert, Button, Input, Textarea } from "@/components/ui/kit";

const SUGGESTED = ["VIP", "Assinante", "alérgica", "sensível", "costuma faltar", "indicação"];

export function ClientAdminForm({ id, tags: initialTags, notes: initialNotes }: { id: string; tags: string[]; notes: string }) {
  const [tags, setTags] = useState(initialTags);
  const [notes, setNotes] = useState(initialNotes);
  const [newTag, setNewTag] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const add = (t: string) => { const v = t.trim(); if (v && !tags.includes(v)) setTags([...tags, v]); setNewTag(""); };
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-1.5">
        {tags.map((t) => (
          <span key={t} className="inline-flex items-center gap-1 rounded-full bg-nude px-3 py-1 text-sm">
            {t}<button onClick={() => setTags(tags.filter((x) => x !== t))} aria-label={`Remover ${t}`}><X className="size-3.5" /></button>
          </span>
        ))}
      </div>
      <div className="flex flex-wrap gap-1">
        {SUGGESTED.filter((s) => !tags.includes(s)).map((s) => <button key={s} onClick={() => add(s)} className="rounded-full border border-dashed border-nude-dark px-2.5 py-0.5 text-xs">+ {s}</button>)}
      </div>
      <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); add(newTag); }}>
        <Input value={newTag} onChange={(e) => setNewTag(e.target.value)} placeholder="Nova tag" className="!min-h-10" />
        <Button size="sm" variant="secondary">Adicionar</Button>
      </form>
      <Textarea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Observações internas (a cliente não vê)" />
      {msg && <Alert tone="success">{msg}</Alert>}
      <Button size="sm" disabled={pending} onClick={() => start(async () => { const r = await updateClientAdmin(id, { tags, admin_notes: notes }); setMsg(r.ok ? r.message ?? "Salvo" : r.error); })}>Salvar</Button>
    </div>
  );
}
