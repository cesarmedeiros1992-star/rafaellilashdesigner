import { env } from "@/lib/env";

/**
 * Clientes cadastradas pela ADM sem e-mail recebem um endereço técnico
 * "sem-email+<id>@<domínio do site>". O domínio existe (passa na validação do
 * Supabase), mas esses endereços nunca recebem mensagens: o envio da fila os ignora.
 * Quando a cliente informar o e-mail, a ADM troca na ficha (setClientEmail).
 */
const PREFIX = "sem-email+";

export const isPlaceholderEmail = (email: string | null | undefined) => !!email && email.startsWith(PREFIX);

/** E-mail para exibir no painel. */
export const displayEmail = (email: string | null | undefined) => (!email || isPlaceholderEmail(email) ? "sem e-mail" : email);

export function placeholderEmail() {
  let host = "rafaellilashdesigner.vercel.app";
  try { const h = new URL(env.siteUrl).hostname; if (h.includes(".")) host = h; } catch { /* usa o padrão */ }
  return `${PREFIX}${crypto.randomUUID().replace(/-/g, "").slice(0, 16)}@${host}`;
}
