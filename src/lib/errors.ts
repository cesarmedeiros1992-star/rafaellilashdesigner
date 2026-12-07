/**
 * Erros de negócio vindos do banco: message = CÓDIGO, hint = texto amigável.
 */
const FALLBACK: Record<string, string> = {
  SLOT_TAKEN: "Esse horário acabou de ser reservado. Escolha outro.",
  SLOT_UNAVAILABLE: "Esse horário não está mais disponível. Escolha outro.",
  NO_CREDITS: "Você não tem sessões disponíveis no plano para essa data.",
  SUBSCRIPTION_NOT_ACTIVE: "Sua assinatura está com pagamento pendente. Regularize para usar suas sessões.",
  MIN_INTERVAL: "Seu plano exige um intervalo mínimo entre as sessões.",
  PROFILE_INCOMPLETE: "Complete seu cadastro para agendar.",
  AUTH_REQUIRED: "Entre na sua conta para continuar.",
  FORBIDDEN: "Acesso restrito.",
  INVALID_STATUS: "Este agendamento não permite essa ação.",
  OUTSIDE_POLICY: "Fora do prazo da política de cancelamento. Fale com a gente pelo WhatsApp.",
  TOO_MANY_PENDING: "Você já tem agendamentos aguardando aprovação.",
};

export type ActionResult<T = unknown> = { ok: true; data?: T; message?: string } | { ok: false; error: string; code?: string };

type PgError = { message?: string; hint?: string | null; code?: string } | null | undefined;

export function friendlyError(err: PgError): { error: string; code?: string } {
  const code = err?.message?.match(/^[A-Z_]+$/) ? err.message : undefined;
  if (code) return { code, error: err?.hint || FALLBACK[code] || "Não foi possível concluir. Tente novamente." };
  if (err?.message?.includes("exclusion constraint")) return { code: "SLOT_TAKEN", error: FALLBACK.SLOT_TAKEN };
  console.error("[erro do banco]", err);
  return { error: "Não foi possível concluir. Tente novamente em instantes." };
}

export function fail(err: PgError): ActionResult<never> {
  return { ok: false, ...friendlyError(err) };
}
