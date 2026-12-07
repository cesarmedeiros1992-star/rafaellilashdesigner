import "server-only";
import { serverEnv } from "@/lib/env";

const escape = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** Converte o texto do modelo (com *negrito* estilo WhatsApp e links) num HTML simples e seguro. */
export function textToHtml(text: string): string {
  const body = escape(text)
    .replace(/\*([^*\n]+)\*/g, "<strong>$1</strong>")
    .replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" style="color:#B76E79">$1</a>')
    .replace(/\n/g, "<br>");
  return `<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.6;color:#2B2024;max-width:560px;margin:auto;padding:24px">${body}</div>`;
}

/** Envia e-mail pela API do Resend (https://resend.com). Sem chave → modo simulação (log). */
export async function sendEmail(to: string, subject: string, text: string): Promise<{ id: string; simulated?: boolean }> {
  const { resendApiKey, emailFrom } = serverEnv();
  if (!resendApiKey) {
    console.info(`[email simulado] para=${to.replace(/(.).+@/, "$1***@")} assunto="${subject}"`);
    return { id: "simulated", simulated: true };
  }
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${resendApiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: emailFrom, to: [to], subject, html: textToHtml(text), text }),
  });
  if (!res.ok) throw new Error(`Resend ${res.status}: ${(await res.text()).slice(0, 200)}`);
  return (await res.json()) as { id: string };
}
