"use server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { fail, type ActionResult } from "@/lib/errors";

const UUID = /^[0-9a-f-]{36}$/i;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Dias com horário livre (o banco aplica a antecedência de avulsa/assinante). */
export async function fetchAvailableDays(locationId: string, serviceId: string, from: string, to: string) {
  if (!UUID.test(locationId) || !UUID.test(serviceId) || !ISO_DATE.test(from) || !ISO_DATE.test(to)) return [];
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_available_days", { p_location: locationId, p_service: serviceId, p_from: from, p_to: to });
  if (error) console.error("[slots] days", error.message);
  return (data ?? []) as { day: string; slots: number }[];
}

/** Horários livres de um dia (só aparecem horários em que o serviço inteiro cabe). */
export async function fetchSlots(locationId: string, serviceId: string, date: string, ignoreAppointment?: string) {
  if (!UUID.test(locationId) || !UUID.test(serviceId) || !ISO_DATE.test(date)) return [];
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_available_slots", {
    p_location: locationId,
    p_service: serviceId,
    p_date: date,
    p_ignore_appointment: ignoreAppointment && UUID.test(ignoreAppointment) ? ignoreAppointment : null,
  });
  if (error) console.error("[slots]", error.message);
  return (data ?? []) as { starts_at: string; ends_at: string }[];
}

export type Quote = {
  price_cents: number;
  discount_cents: number;
  deposit_cents: number;
  deposit_percent: number;
  deposit_enabled: boolean;
  days_since_last: number | null;
  needs_new_application: boolean;
  maintenance_max_days: number;
  subscription_status: string | null;
  plan_name: string | null;
  covered_by_plan: boolean;
  credits_available: number;
  credits_total: number;
  cancel_window_hours: number;
  cancellation_policy: string;
  pix_key: string | null;
};

/** Resumo antes de confirmar: preço, sinal, saldo de sessões e avisos. */
export async function fetchQuote(serviceId: string, startsAt?: string): Promise<Quote | null> {
  if (!UUID.test(serviceId)) return null;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("booking_quote", { p_service: serviceId, p_starts_at: startsAt ?? new Date().toISOString() });
  if (error) { console.error("[quote]", error.message); return null; }
  return data as Quote;
}

export async function bookAppointment(input: {
  locationId: string; serviceId: string; startsAt: string; useCredit: boolean; notes?: string;
}): Promise<ActionResult<{ id: string; status: string; deposit_cents: number; used_credit: boolean }>> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("book_appointment", {
    p_location: input.locationId,
    p_service: input.serviceId,
    p_starts_at: input.startsAt,
    p_use_credit: input.useCredit,
    p_notes: input.notes?.slice(0, 500) ?? null,
  });
  if (error) return fail(error);
  revalidatePath("/minha-conta");
  return { ok: true, data };
}

export async function cancelMyAppointment(id: string, reason: string): Promise<ActionResult<{ late: boolean; credit: string | null }>> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("cancel_appointment", { p_id: id, p_reason: reason?.slice(0, 300) || null });
  if (error) return fail(error);
  revalidatePath("/minha-conta");
  return { ok: true, data };
}

export async function rescheduleMyAppointment(id: string, startsAt: string): Promise<ActionResult<{ status: string }>> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("reschedule_appointment", { p_id: id, p_new_start: startsAt });
  if (error) return fail(error);
  revalidatePath("/minha-conta");
  return { ok: true, data };
}

export async function confirmPresence(id: string): Promise<ActionResult> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("confirm_presence", { p_id: id });
  if (error) return fail(error);
  revalidatePath("/minha-conta");
  return { ok: true };
}

/** Quem está agendando (para o fluxo decidir se pede login/cadastro). */
export async function whoAmI() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { loggedIn: false as const };
  const [{ data: p }, { count }] = await Promise.all([
    supabase.from("profiles").select("full_name, profile_completed_at").eq("id", user.id).maybeSingle(),
    supabase.from("anamneses").select("id", { count: "exact", head: true }).eq("client_id", user.id),
  ]);
  return { loggedIn: true as const, name: p?.full_name ?? "", profileComplete: !!p?.profile_completed_at, hasAnamnesis: (count ?? 0) > 0 };
}
