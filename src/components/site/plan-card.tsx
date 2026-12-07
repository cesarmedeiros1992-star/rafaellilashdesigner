import clsx from "clsx";
import { Check, Crown, Heart, Sparkles } from "lucide-react";
import type { Plan } from "@/lib/types";
import { brl } from "@/lib/format";
import { waLink } from "@/lib/whatsapp";
import { buttonClass } from "@/components/ui/kit";

const ICONS = { crown: Crown, heart: Heart, sparkles: Sparkles } as const;

/** Economia do plano em relação ao avulso (comparativo exibido no site) */
export function planSavings(p: Pick<Plan, "price_cents" | "compare_price_cents">) {
  if (!p.compare_price_cents || p.compare_price_cents <= p.price_cents) return null;
  return Math.round(((p.compare_price_cents - p.price_cents) / p.compare_price_cents) * 100);
}

export function PlanCard({ plan, whatsapp }: { plan: Plan; whatsapp: string | null }) {
  const Icon = ICONS[(plan.icon ?? "crown") as keyof typeof ICONS] ?? Crown;
  const savings = planSavings(plan);
  const extras = (plan.plan_services ?? []).filter((s) => s.credit_type === "extra").map((s) => s.services?.name).filter(Boolean);
  const items = [
    `${plan.sessions_per_cycle} manutenç${plan.sessions_per_cycle > 1 ? "ões" : "ão"} por mês`,
    ...(plan.extras_per_cycle > 0 ? [`${plan.extras_per_cycle} serviço extra por mês (${extras.join(", ")})`] : []),
    ...(plan.outside_discount_pct > 0 ? [`${plan.outside_discount_pct}% de desconto nos demais serviços`] : []),
    ...(plan.priority_advance_days ? [`Agenda liberada com ${plan.priority_advance_days} dias de antecedência`] : ["Agenda liberada antes das avulsas"]),
    "Sem sinal para agendar suas sessões",
    ...(plan.min_commitment_months > 0 ? [`Fidelidade de ${plan.min_commitment_months} meses`] : []),
  ];
  return (
    <article
      className={clsx(
        "relative flex flex-col rounded-3xl border bg-white p-6 shadow-sm",
        plan.highlight ? "border-gold ring-2 ring-gold/40" : "border-nude-dark",
      )}
    >
      {plan.highlight && (
        <span className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-gold px-3 py-1 text-xs font-semibold text-white">
          Mais escolhido
        </span>
      )}
      <div className="flex items-center gap-2 text-gold">
        <Icon className="size-5" aria-hidden />
        <h3 className="text-2xl font-semibold text-ink">{plan.name}</h3>
      </div>
      <p className="mt-2 min-h-12 text-sm text-ink/70">{plan.description}</p>
      <p className="mt-4">
        <span className="font-display text-4xl font-semibold text-ink">{brl(plan.price_cents)}</span>
        <span className="text-sm text-ink/60">/mês</span>
      </p>
      {savings && (
        <p className="mt-2 rounded-xl bg-nude/60 px-3 py-2 text-sm">
          Avulso: <s className="text-ink/60">{brl(plan.compare_price_cents)}/mês</s> → Assinante: <strong>{brl(plan.price_cents)}/mês</strong>
          <span className="ml-1 font-semibold text-rose-deep">— economize {savings}%</span>
        </p>
      )}
      <ul className="mt-5 flex-1 space-y-2 text-sm">
        {items.map((it) => (
          <li key={it} className="flex gap-2">
            <Check className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden /> {it}
          </li>
        ))}
      </ul>
      {/* Fase 1: contratação pelo WhatsApp. Fase 2: checkout recorrente (Pix Automático/cartão/boleto). */}
      <a
        href={waLink(whatsapp, `Oi, Rafaelli! Quero assinar o ${plan.name} 👑`)}
        target="_blank"
        rel="noopener"
        className={buttonClass(plan.highlight ? "gold" : "primary", "lg", "mt-6 w-full")}
      >
        Quero assinar
      </a>
    </article>
  );
}
