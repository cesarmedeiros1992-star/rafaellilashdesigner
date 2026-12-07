/** Rótulos e cores dos status (usados na área da cliente e no ADM). */
export const APPOINTMENT_STATUS: Record<string, { label: string; className: string; color: string }> = {
  pending: { label: "Aguardando aprovação", className: "bg-amber-100 text-amber-900 border-amber-300", color: "#f59e0b" },
  confirmed: { label: "Confirmado", className: "bg-emerald-100 text-emerald-900 border-emerald-300", color: "#10b981" },
  done: { label: "Realizado", className: "bg-stone-200 text-stone-800 border-stone-300", color: "#78716c" },
  cancelled: { label: "Cancelado", className: "bg-rose-100 text-rose-900 border-rose-300", color: "#e11d48" },
  no_show: { label: "Não compareceu", className: "bg-red-100 text-red-900 border-red-300", color: "#b91c1c" },
};

export const SUBSCRIPTION_STATUS: Record<string, { label: string; className: string }> = {
  awaiting_payment: { label: "Aguardando pagamento", className: "bg-amber-100 text-amber-900" },
  active: { label: "Ativa", className: "bg-emerald-100 text-emerald-900" },
  past_due: { label: "Em atraso", className: "bg-red-100 text-red-900" },
  suspended: { label: "Suspensa", className: "bg-red-200 text-red-950" },
  paused: { label: "Pausada", className: "bg-sky-100 text-sky-900" },
  cancelled: { label: "Cancelada", className: "bg-stone-200 text-stone-700" },
};

export const PAYMENT_METHODS: Record<string, string> = {
  pix: "Pix",
  cash: "Dinheiro",
  debit: "Débito",
  credit: "Crédito à vista",
  credit_installments: "Crédito parcelado",
  boleto: "Boleto",
  gateway_pix: "Pix (online)",
  gateway_card: "Cartão (online)",
  gateway_boleto: "Boleto (online)",
  other: "Outro",
};

export const DEPOSIT_STATUS: Record<string, string> = {
  not_required: "Sem sinal",
  awaiting: "Sinal pendente",
  paid: "Sinal pago",
  forfeited: "Sinal retido",
  refunded: "Sinal a devolver",
};

export const WEEKDAYS = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];
