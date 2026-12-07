import "server-only";
import { timingSafeEqual } from "node:crypto";
import { serverEnv } from "@/lib/env";

/** A Vercel Cron envia "Authorization: Bearer <CRON_SECRET>". Comparação em tempo constante. */
export function isCronAuthorized(req: Request): boolean {
  const secret = serverEnv().cronSecret;
  if (!secret) return false;
  const got = Buffer.from(req.headers.get("authorization") ?? "");
  const want = Buffer.from(`Bearer ${secret}`);
  return got.length === want.length && timingSafeEqual(got, want);
}
