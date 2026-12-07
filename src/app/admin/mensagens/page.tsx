import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { Alert, Card, Empty } from "@/components/ui/kit";
import { fmtDateTime } from "@/lib/format";
import { waLink } from "@/lib/whatsapp";
import { MessageRow, TemplateEditor } from "./forms";

export const metadata = { title: "Mensagens" };

export default async function MensagensPage({ searchParams }: { searchParams: Promise<{ aba?: string }> }) {
  const { aba = "fila" } = await searchParams;
  const supabase = await createClient();
  const now = new Date().toISOString();
  const [{ data: queue }, { data: recent }, { data: templates }] = await Promise.all([
    supabase.from("notifications_outbox").select("id, template_key, body, to_address, scheduled_for, profiles(full_name, whatsapp), message_templates(title)")
      .eq("status", "awaiting_click").eq("channel", "whatsapp").lte("scheduled_for", now).order("scheduled_for").limit(100),
    supabase.from("notifications_outbox").select("id, channel, status, sent_at, scheduled_for, last_error, profiles(full_name), message_templates(title)")
      .neq("status", "awaiting_click").order("created_at", { ascending: false }).limit(40),
    supabase.from("message_templates").select("key, title, channels, is_marketing, subject, body, active").order("title"),
  ]);
  const tabs = [["fila", `Para enviar (${queue?.length ?? 0})`], ["enviadas", "Histórico"], ["modelos", "Modelos"]];

  return (
    <div className="space-y-4">
      <h1 className="text-3xl font-semibold">Mensagens</h1>
      <div className="flex gap-1.5 text-sm">
        {tabs.map(([k, l]) => <Link key={k} href={`?aba=${k}`} className={`rounded-full px-4 py-1.5 ${aba === k ? "bg-ink text-white" : "bg-white"}`}>{l}</Link>)}
      </div>

      {aba === "fila" && (
        <>
          <Alert>Toque em <strong>Enviar no WhatsApp</strong>: o app abre com o texto pronto. Depois marque como enviada. E-mails são enviados automaticamente.
            (Na Fase 3 o envio por WhatsApp fica automático via API.)</Alert>
          {!queue?.length ? <Empty>Nenhuma mensagem pendente agora.</Empty> : (
            <div className="space-y-2">
              {queue.map((m) => {
                const p = m.profiles as unknown as { full_name: string; whatsapp: string } | null;
                return (
                  <MessageRow key={m.id} id={m.id} title={(m.message_templates as unknown as { title: string } | null)?.title ?? m.template_key}
                    client={p?.full_name ?? "—"} when={fmtDateTime(m.scheduled_for)} body={m.body} href={waLink(m.to_address ?? p?.whatsapp, m.body)} />
                );
              })}
            </div>
          )}
        </>
      )}

      {aba === "enviadas" && (
        <Card className="divide-y divide-nude-dark/40 p-0 text-sm">
          {(recent ?? []).map((m) => (
            <div key={m.id} className="flex items-center gap-3 px-4 py-2.5">
              <span className="w-16 text-xs uppercase text-ink/50">{m.channel === "email" ? "e-mail" : "whats"}</span>
              <span className="flex-1">{(m.message_templates as unknown as { title: string } | null)?.title} · {(m.profiles as unknown as { full_name: string } | null)?.full_name}</span>
              <span className="text-xs text-ink/55">{fmtDateTime(m.sent_at ?? m.scheduled_for)}</span>
              <span className={`text-xs ${m.status === "sent" ? "text-emerald-700" : m.status === "failed" ? "text-red-700" : "text-ink/50"}`} title={m.last_error ?? undefined}>
                {{ sent: "enviada", failed: "falhou", skipped: "ignorada", pending: "na fila" }[m.status as string] ?? m.status}
              </span>
            </div>
          ))}
        </Card>
      )}

      {aba === "modelos" && (
        <div className="space-y-3">
          <Alert>Variáveis disponíveis: {"{nome} {servico} {data} {hora} {local} {endereco} {sinal} {chave_pix} {motivo} {link} {link_agendar} {link_cuidados} {plano} {valor} {proxima_cobranca} {saldo_sessoes}"}. Mensagens de marketing só vão para quem aceitou receber.</Alert>
          {(templates ?? []).map((t) => <TemplateEditor key={t.key} t={t} />)}
        </div>
      )}
    </div>
  );
}
