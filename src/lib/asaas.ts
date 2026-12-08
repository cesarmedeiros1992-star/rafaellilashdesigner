import "server-only";

/**
 * Cliente mínimo da API do Asaas (v3). Só roda no servidor: a chave nunca vai ao navegador
 * e nenhum dado de cartão passa por aqui (a cliente paga na página segura do Asaas).
 * Sandbox: ASAAS_API_URL=https://api-sandbox.asaas.com/v3 · Produção: https://api.asaas.com/v3
 */
export function asaasConfig() {
  return {
    apiUrl: (process.env.ASAAS_API_URL ?? "").replace(/\/+$/, ""),
    apiKey: process.env.ASAAS_API_KEY ?? "",
    webhookToken: process.env.ASAAS_WEBHOOK_TOKEN ?? "",
  };
}

export function isAsaasConfigured() {
  const c = asaasConfig();
  return Boolean(c.apiUrl && c.apiKey);
}

export class AsaasError extends Error {
  constructor(message: string, public status: number, public details?: unknown) {
    super(message);
  }
}

async function call<T>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  const { apiUrl, apiKey } = asaasConfig();
  if (!apiUrl || !apiKey) throw new AsaasError("Pagamento online ainda não configurado.", 0);
  const res = await fetch(`${apiUrl}${path}`, {
    method: init.method ?? "GET",
    headers: {
      access_token: apiKey,
      "Content-Type": "application/json",
      "User-Agent": "lash-app",
    },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
    cache: "no-store",
  });
  const text = await res.text();
  const data = text ? JSON.parse(text) : {};
  if (!res.ok) {
    const desc = (data?.errors as { description?: string }[] | undefined)?.map((e) => e.description).filter(Boolean).join(" ");
    throw new AsaasError(desc || `Asaas respondeu ${res.status}`, res.status, data);
  }
  return data as T;
}

export type AsaasBillingType = "CREDIT_CARD" | "PIX";

export type AsaasPayment = {
  id: string;
  customer: string;
  subscription?: string | null;
  value: number;
  netValue?: number | null;
  billingType: string;
  status: string;
  dueDate: string;               // AAAA-MM-DD
  paymentDate?: string | null;
  clientPaymentDate?: string | null;
  confirmedDate?: string | null;
  invoiceUrl?: string | null;
  externalReference?: string | null;
};

export type AsaasSubscription = { id: string; customer: string; status: string; nextDueDate: string; externalReference?: string | null };

export async function upsertCustomer(existingId: string | null, c: {
  name: string; cpfCnpj: string; email?: string | null; mobilePhone?: string | null; externalReference: string;
}): Promise<string> {
  const body = {
    name: c.name, cpfCnpj: c.cpfCnpj, externalReference: c.externalReference,
    ...(c.email ? { email: c.email } : {}),
    ...(c.mobilePhone ? { mobilePhone: c.mobilePhone } : {}),
  };
  if (existingId) {
    try {
      const r = await call<{ id: string; deleted?: boolean }>(`/customers/${existingId}`, { method: "PUT", body });
      if (!r.deleted) return r.id;
    } catch (e) {
      if (!(e instanceof AsaasError) || e.status !== 404) throw e;
    }
  }
  const r = await call<{ id: string }>("/customers", { method: "POST", body });
  return r.id;
}

export function createSubscription(s: {
  customer: string; billingType: AsaasBillingType; valueCents: number; nextDueDate: string;
  description: string; externalReference: string;
}) {
  return call<AsaasSubscription>("/subscriptions", {
    method: "POST",
    body: {
      customer: s.customer, billingType: s.billingType, value: s.valueCents / 100, nextDueDate: s.nextDueDate,
      cycle: "MONTHLY", description: s.description, externalReference: s.externalReference,
    },
  });
}

export async function firstSubscriptionPayment(subscriptionId: string): Promise<AsaasPayment | null> {
  const r = await call<{ data: AsaasPayment[] }>(`/subscriptions/${subscriptionId}/payments?limit=10`);
  return [...(r.data ?? [])].sort((a, b) => a.dueDate.localeCompare(b.dueDate))[0] ?? null;
}

/** Para a cobrança recorrente. Já removida no Asaas conta como sucesso. */
export async function deleteSubscription(subscriptionId: string) {
  try {
    await call(`/subscriptions/${subscriptionId}`, { method: "DELETE" });
  } catch (e) {
    if (e instanceof AsaasError && e.status === 404) return;
    throw e;
  }
}

/** Forma de pagamento do Asaas → enum do banco */
export function methodFromBillingType(t: string | null | undefined): "gateway_card" | "gateway_pix" | "gateway_boleto" | null {
  if (t === "CREDIT_CARD") return "gateway_card";
  if (t === "PIX") return "gateway_pix";
  if (t === "BOLETO") return "gateway_boleto";
  return null;
}

export const toCents = (v: number | null | undefined) => (v == null ? null : Math.round(v * 100));
