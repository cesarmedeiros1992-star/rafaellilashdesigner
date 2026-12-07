import "server-only";
import { headers } from "next/headers";

/** IP e navegador da requisição, para registrar aceites (LGPD / termos). */
export async function requestMeta() {
  const h = await headers();
  const ip = (h.get("x-forwarded-for") ?? h.get("x-real-ip") ?? "").split(",")[0].trim() || null;
  return { ip, userAgent: h.get("user-agent")?.slice(0, 500) ?? null };
}
