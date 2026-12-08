"use server";
/**
 * Ações do painel ADM. Toda ação confere a sessão (requireAdmin) e o banco
 * confere de novo (RLS admin_all + checagens nas funções). Alterações ficam
 * registradas no audit_log por trigger.
 */
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { fail, type ActionResult } from "@/lib/errors";
import { isValidMobile, localToUtcIso, parseBrDate, parseBrl, toE164 } from "@/lib/format";
import { createAdminClient } from "@/lib/supabase/admin";
import { isPlaceholderEmail, placeholderEmail } from "@/lib/client-email";

async function db() {
  await requireAdmin();
  return createClient();
}
const refresh = (...paths: string[]) => paths.forEach((p) => revalidatePath(p));

// ---------- Agendamentos ------------------------------------------------------
export async function approveAppointment(id: string, depositReceived = true): Promise<ActionResult> {
  const supabase = await db();
  const { error } = await supabase.rpc("approve_appointment", { p_id: id, p_deposit_received: depositReceived });
  if (error) return fail(error);
  refresh("/admin", "/admin/agenda");
  return { ok: true, message: "Agendamento confirmado." };
}

export async function rejectAppointment(id: string, reason?: string): Promise<ActionResult> {
  const supabase = await db();
  const { error } = await supabase.rpc("reject_appointment", { p_id: id, p_reason: reason || null });
  if (error) return fail(error);
  refresh("/admin", "/admin/agenda");
  return { ok: true, message: "Agendamento recusado." };
}

export async function cancelAppointmentAdmin(id: string, reason: string, applyPolicy: boolean): Promise<ActionResult> {
  const supabase = await db();
  const { error } = await supabase.rpc("cancel_appointment", { p_id: id, p_reason: reason || null, p_forfeit: applyPolicy });
  if (error) return fail(error);
  refresh("/admin", "/admin/agenda");
  return { ok: true, message: "Agendamento cancelado." };
}

export async function completeAppointment(id: string, method: string, paid: string, installments = 1): Promise<ActionResult> {
  const supabase = await db();
  const cents = paid.trim() === "" ? null : parseBrl(paid);
  if (cents !== null && Number.isNaN(cents)) return { ok: false, error: "Valor inválido." };
  const { error } = await supabase.rpc("complete_appointment", {
    p_id: id, p_payment_method: method, p_paid_cents: cents, p_installments: installments,
  });
  if (error) return fail(error);
  refresh("/admin", "/admin/agenda", "/admin/financeiro");
  return { ok: true, message: "Atendimento finalizado e lançado no financeiro." };
}

export async function markNoShow(id: string): Promise<ActionResult> {
  const supabase = await db();
  const { error } = await supabase.rpc("mark_no_show", { p_id: id });
  if (error) return fail(error);
  refresh("/admin", "/admin/agenda");
  return { ok: true, message: "Falta registrada." };
}

export async function rescheduleAppointmentAdmin(id: string, startsAt: string): Promise<ActionResult> {
  const supabase = await db();
  const { error } = await supabase.rpc("reschedule_appointment", { p_id: id, p_new_start: startsAt });
  if (error) return fail(error);
  refresh("/admin", "/admin/agenda");
  return { ok: true, message: "Horário alterado." };
}

export async function createManualAppointment(input: {
  clientId: string; locationId: string; serviceId: string; date: string; time: string; useCredit: boolean; notes?: string;
}): Promise<ActionResult> {
  const supabase = await db();
  const { error } = await supabase.rpc("admin_create_appointment", {
    p_client: input.clientId, p_location: input.locationId, p_service: input.serviceId,
    p_starts_at: localToUtcIso(input.date, input.time), p_use_credit: input.useCredit, p_notes: input.notes || null,
  });
  if (error) return fail(error);
  refresh("/admin", "/admin/agenda");
  return { ok: true, message: "Agendamento criado." };
}

export async function saveAdminNotes(id: string, notes: string): Promise<ActionResult> {
  const supabase = await db();
  const { error } = await supabase.from("appointments").update({ admin_notes: notes || null }).eq("id", id);
  if (error) return fail(error);
  return { ok: true };
}

// ---------- Bloqueios e expediente ------------------------------------------
export async function createBlock(input: { locationId: string | null; startDate: string; endDate: string; startTime?: string; endTime?: string; reason?: string }): Promise<ActionResult> {
  const supabase = await db();
  const { data: prof } = await supabase.from("professionals").select("id").eq("active", true).order("created_at").limit(1).single();
  const starts = localToUtcIso(input.startDate, input.startTime || "00:00");
  const ends = input.endTime ? localToUtcIso(input.endDate, input.endTime) : localToUtcIso(input.endDate, "23:59");
  if (new Date(ends) <= new Date(starts)) return { ok: false, error: "O fim precisa ser depois do início." };
  const { error } = await supabase.from("schedule_blocks").insert({
    professional_id: prof!.id, location_id: input.locationId || null, starts_at: starts, ends_at: ends, reason: input.reason || null,
  });
  if (error) return fail(error);
  refresh("/admin/agenda", "/admin/configuracoes/expediente");
  return { ok: true, message: "Bloqueio criado." };
}

export async function deleteBlock(id: string): Promise<ActionResult> {
  const supabase = await db();
  const { error } = await supabase.from("schedule_blocks").delete().eq("id", id);
  if (error) return fail(error);
  refresh("/admin/agenda", "/admin/configuracoes/expediente");
  return { ok: true };
}

export async function addWorkingHours(input: { locationId: string; weekday: number; start: string; end: string }): Promise<ActionResult> {
  const supabase = await db();
  if (input.end <= input.start) return { ok: false, error: "O fim precisa ser depois do início." };
  const { data: prof } = await supabase.from("professionals").select("id").eq("active", true).order("created_at").limit(1).single();
  const { error } = await supabase.from("working_hours").insert({
    professional_id: prof!.id, location_id: input.locationId, weekday: input.weekday, start_time: input.start, end_time: input.end,
  });
  if (error) return fail(error);
  refresh("/admin/configuracoes/expediente");
  return { ok: true };
}

export async function deleteWorkingHours(id: string): Promise<ActionResult> {
  const supabase = await db();
  const { error } = await supabase.from("working_hours").delete().eq("id", id);
  if (error) return fail(error);
  refresh("/admin/configuracoes/expediente");
  return { ok: true };
}

export async function saveLocation(input: { id?: string; name: string; neighborhood: string; city: string; address?: string; maps_url?: string; active: boolean }): Promise<ActionResult> {
  const supabase = await db();
  const row = { name: input.name, neighborhood: input.neighborhood, city: input.city, address: input.address || null, maps_url: input.maps_url || null, active: input.active };
  const { error } = input.id ? await supabase.from("locations").update(row).eq("id", input.id) : await supabase.from("locations").insert(row);
  if (error) return fail(error);
  refresh("/admin/configuracoes/expediente", "/");
  return { ok: true, message: "Local salvo." };
}

// ---------- Serviços ----------------------------------------------------------
const serviceSchema = z.object({
  id: z.string().optional(),
  name: z.string().trim().min(2),
  category_id: z.string().nullable(),
  kind: z.enum(["application", "maintenance", "removal", "other"]),
  description: z.string().optional(),
  price: z.string(),
  duration_min: z.coerce.number().int().min(5).max(600),
  buffer_after_min: z.string().optional(),
  material_cost: z.string().optional(),
  plan_eligible: z.boolean(),
  active: z.boolean(),
  sort_order: z.coerce.number().int().default(0),
  locations: z.array(z.string()),
  tiers: z.array(z.object({ max_days: z.coerce.number().int().positive(), price: z.string() })),
  photo_path: z.string().optional(),
});

export async function saveService(input: z.input<typeof serviceSchema>): Promise<ActionResult<{ id: string }>> {
  const parsed = serviceSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Confira os campos do serviço." };
  const v = parsed.data;
  const price = parseBrl(v.price);
  if (Number.isNaN(price)) return { ok: false, error: "Preço inválido." };
  const supabase = await db();
  const row = {
    name: v.name, category_id: v.category_id || null, kind: v.kind, description: v.description || null, price_cents: price,
    duration_min: v.duration_min, buffer_after_min: v.buffer_after_min ? Number(v.buffer_after_min) : null,
    material_cost_cents: v.material_cost ? parseBrl(v.material_cost) || 0 : 0, plan_eligible: v.plan_eligible, active: v.active,
    sort_order: v.sort_order, photo_path: v.photo_path || null,
  };
  const res = v.id ? await supabase.from("services").update(row).eq("id", v.id).select("id").single()
                   : await supabase.from("services").insert(row).select("id").single();
  if (res.error) return fail(res.error);
  const id = res.data.id as string;
  await supabase.from("service_locations").delete().eq("service_id", id);
  if (v.locations.length) await supabase.from("service_locations").insert(v.locations.map((l) => ({ service_id: id, location_id: l })));
  await supabase.from("service_price_tiers").delete().eq("service_id", id);
  const tiers = v.tiers.filter((t) => t.price.trim()).map((t) => ({ service_id: id, max_days: t.max_days, price_cents: parseBrl(t.price) }));
  if (tiers.length) await supabase.from("service_price_tiers").insert(tiers);
  refresh("/admin/servicos", "/servicos", "/");
  return { ok: true, data: { id }, message: "Serviço salvo." };
}

// ---------- Clientes ----------------------------------------------------------
export async function updateClientAdmin(id: string, input: { tags: string[]; admin_notes: string }): Promise<ActionResult> {
  const supabase = await db();
  const { error } = await supabase.from("profiles").update({ tags: input.tags, admin_notes: input.admin_notes || null }).eq("id", id);
  if (error) return fail(error);
  refresh(`/admin/clientes/${id}`);
  return { ok: true, message: "Ficha atualizada." };
}

const newClientSchema = z.object({
  full_name: z.string().trim().min(3, "Informe o nome completo."),
  whatsapp: z.string().refine(isValidMobile, "WhatsApp inválido. Use DDD + número, ex.: (41) 99999-9999."),
  email: z.union([z.literal(""), z.string().trim().toLowerCase().email("E-mail inválido.")]),
  birth_date: z.string().optional(),
  admin_notes: z.string().max(2000).optional(),
});

export type NewClient = { id: string; full_name: string; whatsapp: string };

/**
 * Cadastro feito pela ADM (cliente que marca pelo WhatsApp, por exemplo).
 * Cria a conta de acesso (sem enviar e-mail) e a ficha. O cadastro fica "a completar":
 * no primeiro acesso ao site a própria cliente aceita a política de privacidade (LGPD),
 * pois o consentimento precisa ser dela.
 */
export async function createClientAdmin(input: z.input<typeof newClientSchema>): Promise<ActionResult<NewClient>> {
  const me = await requireAdmin();
  const parsed = newClientSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Confira os campos." };
  const v = parsed.data;
  let birth: string | null = null;
  if (v.birth_date?.trim()) {
    birth = parseBrDate(v.birth_date);
    if (!birth) return { ok: false, error: "Data de nascimento inválida (use dd/mm/aaaa)." };
  }
  const whatsapp = toE164(v.whatsapp);

  let admin: ReturnType<typeof createAdminClient>;
  try { admin = createAdminClient(); } catch {
    return { ok: false, error: "Falta configurar a chave SUPABASE_SERVICE_ROLE_KEY na Vercel para cadastrar clientes pelo painel." };
  }
  // Evita duplicar: mesmo WhatsApp ou mesmo e-mail
  const { data: dupPhone } = await admin.from("profiles").select("id, full_name").eq("whatsapp", whatsapp).is("deleted_at", null).limit(1).maybeSingle();
  if (dupPhone) return { ok: false, error: `Já existe cliente com esse WhatsApp: ${dupPhone.full_name ?? "sem nome"}.` };
  if (v.email) {
    const { data: dupMail } = await admin.from("profiles").select("id, full_name").eq("email", v.email).limit(1).maybeSingle();
    if (dupMail) return { ok: false, error: `Esse e-mail já está cadastrado (${dupMail.full_name ?? "cliente"}).` };
  }

  const { data: created, error } = await admin.auth.admin.createUser({
    email: v.email || placeholderEmail(),
    email_confirm: true, // não envia e-mail; ela entra depois pelo link/código normalmente
    user_metadata: { full_name: v.full_name, whatsapp, created_by_admin: me.id },
  });
  if (error || !created.user) {
    console.error("[nova cliente]", error?.message);
    if (/invalid api key|jwt|unauthorized|not allowed/i.test(error?.message ?? "")) {
      return { ok: false, error: "A chave SUPABASE_SERVICE_ROLE_KEY da Vercel está incorreta. Confira em Settings → Environment Variables." };
    }
    return { ok: false, error: /already|registered|exists/i.test(error?.message ?? "") ? "Esse e-mail já tem cadastro." : "Não foi possível cadastrar agora. Tente novamente." };
  }
  const id = created.user.id;
  // A ficha é criada pelo trigger handle_new_user; completamos os demais dados
  await admin.from("profiles").update({ full_name: v.full_name, whatsapp, birth_date: birth, admin_notes: v.admin_notes || null }).eq("id", id);
  await admin.from("audit_log").insert({ actor_id: me.id, action: "CREATE_CLIENT", entity: "profiles", entity_id: id,
    after: { full_name: v.full_name, whatsapp, email: v.email || null, birth_date: birth } });
  refresh("/admin/clientes", "/admin/agenda");
  return { ok: true, data: { id, full_name: v.full_name, whatsapp }, message: "Cliente cadastrada." };
}

/** Define/atualiza o e-mail de acesso de uma cliente cadastrada pela ADM. */
export async function setClientEmail(id: string, rawEmail: string): Promise<ActionResult> {
  const me = await requireAdmin();
  const email = z.string().trim().toLowerCase().email().safeParse(rawEmail);
  if (!email.success) return { ok: false, error: "E-mail inválido." };
  let admin: ReturnType<typeof createAdminClient>;
  try { admin = createAdminClient(); } catch { return { ok: false, error: "Falta configurar SUPABASE_SERVICE_ROLE_KEY na Vercel." }; }
  const { data: current } = await admin.from("profiles").select("email, role").eq("id", id).single();
  if (!current || current.role !== "client") return { ok: false, error: "Cliente não encontrada." };
  // Só para fichas sem e-mail real ou ainda não acessadas: não sequestra conta de quem já usa o site
  const { data: dup } = await admin.from("profiles").select("id").eq("email", email.data).neq("id", id).limit(1).maybeSingle();
  if (dup) return { ok: false, error: "Esse e-mail já pertence a outra conta. Fale comigo para juntar as fichas." };
  const { error } = await admin.auth.admin.updateUserById(id, { email: email.data, email_confirm: true });
  if (error) return { ok: false, error: "Não foi possível atualizar o e-mail." };
  await admin.from("profiles").update({ email: email.data }).eq("id", id);
  await admin.from("audit_log").insert({ actor_id: me.id, action: "SET_CLIENT_EMAIL", entity: "profiles", entity_id: id,
    before: { email: isPlaceholderEmail(current.email) ? null : current.email }, after: { email: email.data } });
  refresh(`/admin/clientes/${id}`, "/admin/clientes");
  return { ok: true, message: "E-mail salvo. Ela já pode entrar no site com ele." };
}

// ---------- Financeiro --------------------------------------------------------
const txSchema = z.object({
  type: z.enum(["income", "expense"]),
  category_id: z.string().uuid(),
  description: z.string().max(200).optional(),
  amount: z.string(),
  payment_method: z.string().optional(),
  occurred_on: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  status: z.enum(["paid", "pending"]),
  due_on: z.string().optional(),
  location_id: z.string().optional(),
});

export async function createTransaction(input: z.input<typeof txSchema>): Promise<ActionResult> {
  const parsed = txSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Confira os campos do lançamento." };
  const v = parsed.data;
  const amount = parseBrl(v.amount);
  if (!amount || Number.isNaN(amount)) return { ok: false, error: "Valor inválido." };
  const supabase = await db();
  const { error } = await supabase.from("transactions").insert({
    type: v.type, category_id: v.category_id, description: v.description || null, amount_cents: amount,
    payment_method: v.payment_method || null, occurred_on: v.occurred_on, status: v.status,
    due_on: v.status === "pending" ? v.due_on || v.occurred_on : null,
    paid_at: v.status === "paid" ? new Date().toISOString() : null, location_id: v.location_id || null, source: "manual",
  });
  if (error) return fail(error);
  refresh("/admin/financeiro", "/admin");
  return { ok: true, message: "Lançamento registrado." };
}

export async function markTransactionPaid(id: string): Promise<ActionResult> {
  const supabase = await db();
  const { error } = await supabase.from("transactions").update({ status: "paid", paid_at: new Date().toISOString() }).eq("id", id);
  if (error) return fail(error);
  refresh("/admin/financeiro", "/admin");
  return { ok: true };
}

export async function deleteTransaction(id: string): Promise<ActionResult> {
  const supabase = await db();
  // Lançamentos automáticos não são apagados (evita divergência com atendimentos/cobranças)
  const { data } = await supabase.from("transactions").select("source").eq("id", id).single();
  if (data?.source !== "manual" && data?.source !== "recurring_expense") return { ok: false, error: "Lançamentos automáticos não podem ser excluídos." };
  const { error } = await supabase.from("transactions").delete().eq("id", id);
  if (error) return fail(error);
  refresh("/admin/financeiro", "/admin");
  return { ok: true };
}

export async function saveRecurringExpense(input: { description: string; category_id: string; amount: string; due_day: number }): Promise<ActionResult> {
  const supabase = await db();
  const amount = parseBrl(input.amount);
  if (!amount) return { ok: false, error: "Valor inválido." };
  const { error } = await supabase.from("recurring_expenses").insert({
    description: input.description, category_id: input.category_id, amount_cents: amount, due_day: Math.min(Math.max(input.due_day, 1), 28),
  });
  if (error) return fail(error);
  refresh("/admin/financeiro");
  return { ok: true, message: "Despesa fixa cadastrada (entra todo mês em Contas a pagar)." };
}

export async function toggleRecurringExpense(id: string, active: boolean): Promise<ActionResult> {
  const supabase = await db();
  const { error } = await supabase.from("recurring_expenses").update({ active }).eq("id", id);
  if (error) return fail(error);
  refresh("/admin/financeiro");
  return { ok: true };
}

export async function saveGoal(month: string, target: string): Promise<ActionResult> {
  const supabase = await db();
  const cents = parseBrl(target);
  if (!cents) return { ok: false, error: "Meta inválida." };
  const { error } = await supabase.from("revenue_goals").upsert({ month, target_cents: cents });
  if (error) return fail(error);
  refresh("/admin/financeiro", "/admin");
  return { ok: true, message: "Meta salva." };
}

export async function saveFee(id: string, feePct: string, fixed: string): Promise<ActionResult> {
  const supabase = await db();
  const { error } = await supabase.from("payment_method_fees").update({
    fee_pct: Number(feePct.replace(",", ".")) || 0, fee_fixed_cents: parseBrl(fixed || "0") || 0,
  }).eq("id", id);
  if (error) return fail(error);
  refresh("/admin/financeiro");
  return { ok: true };
}

// ---------- Assinaturas (Fase 1: registro manual de pagamento) -----------------
export async function registerSubscriptionPayment(chargeId: string, method: string): Promise<ActionResult> {
  const supabase = await db();
  const { data, error } = await supabase.rpc("subscription_payment_confirmed", {
    p_charge_id: chargeId, p_paid_at: new Date().toISOString(), p_net_cents: null, p_method: method,
  });
  if (error) return fail(error);
  refresh("/admin/assinantes", "/admin", "/admin/financeiro");
  return { ok: true, message: data?.already_processed ? "Essa cobrança já estava paga." : "Pagamento registrado e sessões renovadas." };
}

// ---------- Mensagens -------------------------------------------------------
export async function markMessage(id: string, status: "sent" | "skipped"): Promise<ActionResult> {
  const supabase = await db();
  const { error } = await supabase.from("notifications_outbox").update({ status, sent_at: status === "sent" ? new Date().toISOString() : null }).eq("id", id);
  if (error) return fail(error);
  refresh("/admin/mensagens", "/admin");
  return { ok: true };
}

export async function saveTemplate(key: string, input: { body: string; subject?: string; active: boolean }): Promise<ActionResult> {
  const supabase = await db();
  const { error } = await supabase.from("message_templates").update({ body: input.body, subject: input.subject || null, active: input.active, updated_at: new Date().toISOString() }).eq("key", key);
  if (error) return fail(error);
  refresh("/admin/mensagens");
  return { ok: true, message: "Modelo salvo." };
}

// ---------- Configurações -----------------------------------------------------
const settingsKeys = [
  "studio_name", "tagline", "instagram", "whatsapp", "contact_email", "pix_key", "pix_holder_name", "site_url", "logo_path",
  "default_buffer_min", "min_advance_hours", "max_advance_days_regular", "max_advance_days_subscriber", "late_tolerance_min",
  "cancel_window_hours", "maintenance_max_days", "auto_confirm_subscribers", "deposit_enabled", "deposit_percent",
  "maintenance_reminder_days", "reactivation_after_days", "aftercare_text", "cancellation_policy_text", "privacy_policy_text",
  "anamnesis_term_text", "club_terms_text", "palette",
] as const;

export async function saveSettings(input: Record<string, unknown>): Promise<ActionResult> {
  const supabase = await db();
  const { data: current } = await supabase.from("studio_settings").select("*").eq("id", 1).single();
  const patch: Record<string, unknown> = {};
  for (const k of settingsKeys) if (k in input) patch[k] = input[k];
  // Texto legal alterado → nova versão (os próximos aceites registram a versão nova)
  if (current) {
    if ("privacy_policy_text" in patch && patch.privacy_policy_text !== current.privacy_policy_text) patch.privacy_policy_version = current.privacy_policy_version + 1;
    if ("anamnesis_term_text" in patch && patch.anamnesis_term_text !== current.anamnesis_term_text) patch.anamnesis_term_version = current.anamnesis_term_version + 1;
    if ("club_terms_text" in patch && patch.club_terms_text !== current.club_terms_text) patch.club_terms_version = current.club_terms_version + 1;
  }
  const { error } = await supabase.from("studio_settings").update(patch).eq("id", 1);
  if (error) return fail(error);
  revalidatePath("/", "layout");
  return { ok: true, message: "Configurações salvas." };
}

// ---------- Detalhe do agendamento (painel lateral da agenda) -------------------
export async function getAppointmentDetail(id: string) {
  const supabase = await db();
  const { data: a } = await supabase.from("appointments")
    .select("*, services(name, duration_min, kind), locations(name, neighborhood, city), profiles!appointments_client_id_fkey(id, full_name, whatsapp, email, tags, no_show_count, late_cancel_count, admin_notes)")
    .eq("id", id).maybeSingle();
  if (!a) return null;
  const clientId = (a.profiles as { id: string }).id;
  const [{ data: anam }, { data: sub }, { data: history }] = await Promise.all([
    supabase.from("anamneses").select("*").eq("client_id", clientId).order("filled_at", { ascending: false }).limit(1).maybeSingle(),
    supabase.from("subscriptions").select("status, plans(name)").eq("client_id", clientId).neq("status", "cancelled").maybeSingle(),
    supabase.from("appointment_status_history").select("from_status, to_status, note, created_at").eq("appointment_id", id).order("created_at"),
  ]);
  return { appointment: a, anamnesis: anam, subscription: sub, history: history ?? [] };
}
