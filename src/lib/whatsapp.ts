/**
 * Mensagens por WhatsApp.
 * Fase 1: links "clique para enviar" (wa.me) com o texto preenchido.
 * Fase 3: implementar um MessageProvider (Z-API, Twilio ou Meta Cloud API)
 * e o worker /api/cron/dispatch passa a enviar os itens da fila sozinho.
 */
export function waLink(phoneE164: string | null | undefined, text?: string): string {
  const digits = (phoneE164 ?? "").replace(/\D/g, "");
  const q = text ? `?text=${encodeURIComponent(text)}` : "";
  return `https://wa.me/${digits}${q}`;
}

export interface MessageProvider {
  name: string;
  sendWhatsApp(toE164: string, body: string): Promise<{ id: string }>;
}
