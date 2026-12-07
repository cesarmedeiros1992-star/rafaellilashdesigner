"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { requestMeta } from "@/lib/request";
import { isValidMobile, parseBrDate, toE164 } from "@/lib/format";
import type { ActionResult } from "@/lib/errors";

async function currentUserId() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  return { supabase, userId: user?.id ?? null };
}

const anamnesisSchema = z.object({
  allergy_cyanoacrylate: z.boolean(), allergy_latex: z.boolean(), allergy_tape: z.boolean(),
  allergy_other: z.string().max(300).optional(), eye_sensitivity: z.boolean(), contact_lenses: z.boolean(),
  recent_eye_surgery: z.boolean(), eye_infection: z.boolean(), pregnant_or_breastfeeding: z.boolean(),
  eye_drops_or_medication: z.string().max(300).optional(), rubs_eyes: z.boolean(),
  sleep_position: z.enum(["costas", "lado", "brucos", "varia"]), notes: z.string().max(1000).optional(),
  accept_term: z.literal(true, { message: "É preciso aceitar o termo de consentimento." }),
});
export type AnamnesisInput = z.input<typeof anamnesisSchema>;

/** Ficha de anamnese + aceite do termo (data, hora e IP registrados pelo servidor). */
export async function submitAnamnesis(input: AnamnesisInput): Promise<ActionResult> {
  const parsed = anamnesisSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const { userId } = await currentUserId();
  if (!userId) return { ok: false, error: "Sua sessão expirou. Entre novamente." };
  const { ip, userAgent } = await requestMeta();
  const { error } = await createAdminClient().rpc("submit_anamnesis", {
    p_client_id: userId, p_answers: parsed.data, p_ip: ip, p_user_agent: userAgent,
  });
  if (error) return { ok: false, error: error.hint || "Não foi possível salvar a ficha." };
  revalidatePath("/minha-conta");
  return { ok: true };
}

const dataSchema = z.object({
  fullName: z.string().trim().min(3, "Informe o nome completo."),
  whatsapp: z.string().refine(isValidMobile, "WhatsApp inválido."),
  birthDate: z.string().refine((v) => !!parseBrDate(v), "Data inválida (dd/mm/aaaa)."),
  marketing: z.boolean(),
});

/** Editar meus dados (o RLS e o trigger do banco protegem as colunas sensíveis). */
export async function updateMyData(input: z.input<typeof dataSchema>): Promise<ActionResult> {
  const parsed = dataSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const { supabase, userId } = await currentUserId();
  if (!userId) return { ok: false, error: "Sessão expirada." };
  const { data: before } = await supabase.from("profiles").select("marketing_opt_in").eq("id", userId).single();
  const { error } = await supabase.from("profiles").update({
    full_name: parsed.data.fullName, whatsapp: toE164(parsed.data.whatsapp),
    birth_date: parseBrDate(parsed.data.birthDate), marketing_opt_in: parsed.data.marketing,
  }).eq("id", userId);
  if (error) return { ok: false, error: "Não foi possível salvar." };
  // Mudança no consentimento de marketing fica registrada
  if (before && before.marketing_opt_in !== parsed.data.marketing) {
    const { ip, userAgent } = await requestMeta();
    const admin = createAdminClient();
    if (parsed.data.marketing) {
      await admin.from("consents").insert({ client_id: userId, type: "marketing", ip, user_agent: userAgent });
    } else {
      await admin.from("consents").update({ revoked_at: new Date().toISOString() })
        .eq("client_id", userId).eq("type", "marketing").is("revoked_at", null);
    }
  }
  revalidatePath("/minha-conta");
  return { ok: true, message: "Dados atualizados." };
}

/** LGPD: excluir conta. Anonimiza os dados, apaga fotos e desativa o login. */
export async function deleteMyAccount(confirmText: string): Promise<ActionResult> {
  if (confirmText.trim().toUpperCase() !== "EXCLUIR") return { ok: false, error: 'Digite EXCLUIR para confirmar.' };
  const { supabase, userId } = await currentUserId();
  if (!userId) return { ok: false, error: "Sessão expirada." };
  const admin = createAdminClient();
  const { data: photos } = await admin.from("appointment_photos").select("storage_path").eq("client_id", userId);
  if (photos?.length) await admin.storage.from("client-photos").remove(photos.map((p) => p.storage_path));
  const { error } = await admin.rpc("anonymize_client", { p_client_id: userId });
  if (error) return { ok: false, error: "Não foi possível excluir agora. Fale com o studio." };
  await admin.auth.admin.updateUserById(userId, { email: `${userId}@removido.invalid`, ban_duration: "876000h", user_metadata: {} });
  await supabase.auth.signOut();
  redirect("/?conta=excluida");
}
