"use client";
import { useState, useTransition } from "react";
import { saveSettings, uploadPublicAsset } from "@/app/actions/admin";
import { Alert, Button, Card, Checkbox, Field, Input, Textarea } from "@/components/ui/kit";

/* eslint-disable @typescript-eslint/no-explicit-any */
const NUM = ["default_buffer_min", "min_advance_hours", "max_advance_days_regular", "max_advance_days_subscriber", "late_tolerance_min",
  "cancel_window_hours", "maintenance_max_days", "deposit_percent", "maintenance_reminder_days", "reactivation_after_days"];

export function SettingsForm({ s }: { s: any }) {
  const [v, setV] = useState<any>({ ...s, palette: { ...s.palette } });
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  const txt = (k: string) => ({ value: v[k] ?? "", onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setV({ ...v, [k]: e.target.value }) });
  const num = (k: string) => ({ type: "number", min: 0, value: v[k] ?? 0, onChange: (e: React.ChangeEvent<HTMLInputElement>) => setV({ ...v, [k]: e.target.value }) });
  const color = (k: string) => ({ type: "color", value: v.palette[k], onChange: (e: React.ChangeEvent<HTMLInputElement>) => setV({ ...v, palette: { ...v.palette, [k]: e.target.value } }), className: "!min-h-10 w-16 p-1" });

  function save() {
    const payload: Record<string, unknown> = { ...v };
    for (const k of NUM) payload[k] = Number(v[k]) || 0;
    start(async () => { const r = await saveSettings(payload); setMsg({ ok: r.ok, text: r.ok ? r.message ?? "Salvo" : r.error }); });
  }
  async function uploadLogo(file: File) {
    const fd = new FormData(); fd.set("file", file); fd.set("folder", "brand");
    const r = await uploadPublicAsset(fd);
    if (r.ok && r.data) setV((x: any) => ({ ...x, logo_path: r.data!.path })); else if (!r.ok) setMsg({ ok: false, text: r.error });
  }

  return (
    <div className="space-y-4">
      <Card className="space-y-4">
        <h2 className="text-xl font-semibold">Estúdio</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Nome" htmlFor="sn"><Input id="sn" {...txt("studio_name")} /></Field>
          <Field label="Frase de destaque" htmlFor="tg"><Input id="tg" {...txt("tagline")} /></Field>
          <Field label="Instagram (sem @)" htmlFor="ig"><Input id="ig" {...txt("instagram")} /></Field>
          <Field label="WhatsApp (+55…)" htmlFor="wa"><Input id="wa" {...txt("whatsapp")} /></Field>
          <Field label="E-mail de contato" htmlFor="em"><Input id="em" type="email" {...txt("contact_email")} /></Field>
          <Field label="Endereço do site" htmlFor="su" hint="Usado nos links das mensagens"><Input id="su" {...txt("site_url")} /></Field>
          <Field label="Chave Pix" htmlFor="pk"><Input id="pk" {...txt("pix_key")} /></Field>
          <Field label="Titular do Pix" htmlFor="ph"><Input id="ph" {...txt("pix_holder_name")} /></Field>
        </div>
        <Field label="Logo" htmlFor="logo" hint={v.logo_path ? `Atual: ${v.logo_path}` : "PNG/SVG com fundo transparente"}>
          <input id="logo" type="file" accept="image/png,image/svg+xml,image/webp,image/jpeg" onChange={(e) => e.target.files?.[0] && uploadLogo(e.target.files[0])} />
        </Field>
        <div>
          <p className="mb-1.5 text-sm font-medium text-ink/80">Paleta de cores</p>
          <div className="flex flex-wrap gap-4 text-sm">
            {[["primary", "Principal"], ["accent", "Destaque"], ["background", "Fundo"], ["surface", "Superfície"], ["text", "Texto"]].map(([k, l]) => (
              <label key={k} className="flex items-center gap-2"><Input {...color(k)} aria-label={l} />{l}</label>
            ))}
          </div>
        </div>
      </Card>

      <Card className="space-y-4">
        <h2 className="text-xl font-semibold">Agenda e regras</h2>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Intervalo padrão entre atendimentos (min)" htmlFor="b"><Input id="b" {...num("default_buffer_min")} /></Field>
          <Field label="Antecedência mínima (horas)" htmlFor="ma"><Input id="ma" {...num("min_advance_hours")} /></Field>
          <Field label="Janela de agendamento (dias)" htmlFor="mr"><Input id="mr" {...num("max_advance_days_regular")} /></Field>
          <Field label="Janela para assinantes (dias)" htmlFor="ms"><Input id="ms" {...num("max_advance_days_subscriber")} /></Field>
          <Field label="Tolerância de atraso (min)" htmlFor="lt"><Input id="lt" {...num("late_tolerance_min")} /></Field>
          <Field label="Cancelamento sem custo até (horas antes)" htmlFor="cw"><Input id="cw" {...num("cancel_window_hours")} /></Field>
          <Field label="Manutenção válida até (dias)" htmlFor="mm" hint="Depois disso vira nova aplicação"><Input id="mm" {...num("maintenance_max_days")} /></Field>
          <Field label="Lembrete de manutenção após (dias)" htmlFor="mrd"><Input id="mrd" {...num("maintenance_reminder_days")} /></Field>
          <Field label="Reativação após (dias sem vir)" htmlFor="ra"><Input id="ra" {...num("reactivation_after_days")} /></Field>
        </div>
        <Checkbox label="Confirmar automaticamente agendamentos de assinantes" checked={!!v.auto_confirm_subscribers} onChange={(e) => setV({ ...v, auto_confirm_subscribers: e.target.checked })} />
        <div className="flex flex-wrap items-center gap-4">
          <Checkbox label="Cobrar sinal de quem não é assinante" checked={!!v.deposit_enabled} onChange={(e) => setV({ ...v, deposit_enabled: e.target.checked })} />
          {v.deposit_enabled && <label className="flex items-center gap-2 text-sm"><Input className="!min-h-10 w-20" {...num("deposit_percent")} max={100} aria-label="Percentual do sinal" /> % do valor</label>}
        </div>
      </Card>

      <Card className="space-y-4">
        <h2 className="text-xl font-semibold">Textos</h2>
        <p className="text-xs text-ink/60">Aceitam Markdown simples (## título, **negrito**, - listas). Alterar a política de privacidade, o termo da anamnese ou o termo do Clube cria uma nova versão; os próximos aceites registram a versão nova.</p>
        <Field label="Cuidados pós-procedimento" htmlFor="ac"><Textarea id="ac" rows={8} {...txt("aftercare_text")} /></Field>
        <Field label="Política de cancelamento" htmlFor="cp"><Textarea id="cp" rows={5} {...txt("cancellation_policy_text")} /></Field>
        <Field label={`Política de privacidade (v${s.privacy_policy_version})`} htmlFor="pp"><Textarea id="pp" rows={8} {...txt("privacy_policy_text")} /></Field>
        <Field label={`Termo da anamnese (v${s.anamnesis_term_version})`} htmlFor="at"><Textarea id="at" rows={4} {...txt("anamnesis_term_text")} /></Field>
        <Field label={`Termo do Clube (v${s.club_terms_version})`} htmlFor="ct"><Textarea id="ct" rows={6} {...txt("club_terms_text")} /></Field>
      </Card>

      <div className="sticky bottom-20 z-10 space-y-2 lg:bottom-4">
        {msg && <Alert tone={msg.ok ? "success" : "error"}>{msg.text}</Alert>}
        <Button onClick={save} disabled={pending} className="w-full shadow-lg sm:w-auto">{pending ? "Salvando…" : "Salvar configurações"}</Button>
      </div>
    </div>
  );
}
