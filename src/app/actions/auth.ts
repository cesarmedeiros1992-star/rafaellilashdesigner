"use server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { env } from "@/lib/env";
import { requestMeta } from "@/lib/request";
import { isValidMobile, parseBrDate, toE164 } from "@/lib/format";
import type { ActionResult } from "@/lib/errors";

const emailSchema = z.string().trim().toLowerCase().email("Informe um e-mail válido.");

/** Passo 1: envia o código de 6 dígitos (e o link mágico) para o e-mail. Sem senha. */
export async function sendLoginCode(rawEmail: string, next = "/minha-conta"): Promise<ActionResult> {
  const parsed = emailSchema.safeParse(rawEmail);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const supabase = await createClient();
  const safeNext = next.startsWith("/") && !next.startsWith("//") ? next : "/minha-conta";
  const { error } = await supabase.auth.signInWithOtp({
    email: parsed.data,
    options: {
      shouldCreateUser: true,
      emailRedirectTo: `${env.siteUrl}/auth/confirm?next=${encodeURIComponent(safeNext)}`,
    },
  });
  if (error) {
    if (error.status === 429) return { ok: false, error: "Muitas tentativas. Aguarde um minuto e tente de novo." };
    console.error("[login] signInWithOtp", error.message);
    return { ok: false, error: "Não conseguimos enviar o código agora. Tente novamente." };
  }
  return { ok: true };
}

/** Passo 2: confere o código digitado. Retorna se o cadastro ainda precisa ser completado. */
export async function verifyLoginCode(rawEmail: string, token: string): Promise<ActionResult<{ needsProfile: boolean; isAdmin: boolean }>> {
  const email = emailSchema.safeParse(rawEmail);
  const code = token.replace(/\D/g, "");
  if (!email.success || code.length < 6) return { ok: false, error: "Digite o código que enviamos por e-mail." };
  const supabase = await createClient();
  const { data, error } = await supabase.auth.verifyOtp({ email: email.data, token: code, type: "email" });
  if (error || !data.user) return { ok: false, error: "Código inválido ou expirado. Peça um novo código." };
  const { data: profile } = await supabase.from("profiles").select("profile_completed_at, role").eq("id", data.user.id).maybeSingle();
  return { ok: true, data: { needsProfile: !profile?.profile_completed_at, isAdmin: profile?.role === "admin" } };
}

const profileSchema = z.object({
  fullName: z.string().trim().min(3, "Informe o nome completo.").refine((v) => v.split(/\s+/).length >= 2, "Informe nome e sobrenome."),
  whatsapp: z.string().refine(isValidMobile, "WhatsApp inválido. Use DDD + número, ex.: (41) 99999-9999."),
  birthDate: z.string().transform((v, ctx) => {
    const iso = parseBrDate(v);
    if (!iso) ctx.addIssue({ code: "custom", message: "Data inválida. Use dd/mm/aaaa." });
    return iso ?? "";
  }),
  lgpd: z.literal(true, { message: "É preciso aceitar a política de privacidade." }),
  marketing: z.boolean(),
  referral: z.string().trim().max(20).optional(),
});

export type ProfileInput = z.input<typeof profileSchema>;

/** Cadastro rápido: nome, WhatsApp, aniversário e aceite LGPD (registrado com data, hora e IP). */
export async function completeProfile(input: ProfileInput): Promise<ActionResult> {
  const parsed = profileSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Sua sessão expirou. Entre novamente." };

  const { ip, userAgent } = await requestMeta();
  // Service role: o IP/navegador do aceite vem do servidor, não do navegador da cliente
  const admin = createAdminClient();
  const { error } = await admin.rpc("complete_profile", {
    p_client_id: user.id,
    p_full_name: parsed.data.fullName,
    p_whatsapp: toE164(parsed.data.whatsapp),
    p_birth_date: parsed.data.birthDate,
    p_marketing: parsed.data.marketing,
    p_ip: ip,
    p_user_agent: userAgent,
    p_referral_code: parsed.data.referral || null,
  });
  if (error) return { ok: false, error: error.hint || "Não foi possível salvar seu cadastro." };
  return { ok: true };
}
