import type { Metadata } from "next";
import { CalendarCheck, Crown, RefreshCw, PauseCircle } from "lucide-react";
import { getPlans, getSettings } from "@/lib/data";
import { PageTitle } from "@/components/ui/kit";
import { PlanCard } from "@/components/site/plan-card";
import { Markdown } from "@/components/ui/markdown";

export const metadata: Metadata = { title: "Clube de Assinatura" };

const STEPS = [
  { icon: Crown, title: "Escolha seu plano", text: "Mensalidade fixa, assinada aqui mesmo pelo site." },
  { icon: RefreshCw, title: "Sessões todo mês", text: "Os créditos renovam quando a mensalidade é paga." },
  { icon: CalendarCheck, title: "Agende sem sinal", text: "Assinantes têm prioridade e confirmação automática." },
  { icon: PauseCircle, title: "Sem fidelidade", text: "Pague no cartão ou Pix e cancele quando quiser, sem multa." },
];

export default async function ClubePage() {
  const [plans, s] = await Promise.all([getPlans(), getSettings()]);
  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <PageTitle eyebrow="Clube de Assinatura" title="Extensão de cílios por assinatura"
        subtitle="Cílios sempre impecáveis, com economia e prioridade na agenda." />
      <div className="mb-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {STEPS.map((st) => (
          <div key={st.title} className="rounded-2xl bg-nude/60 p-5">
            <st.icon className="size-6 text-gold" aria-hidden />
            <h2 className="mt-2 text-xl font-semibold">{st.title}</h2>
            <p className="text-sm text-ink/70">{st.text}</p>
          </div>
        ))}
      </div>
      <div className="grid gap-6 md:grid-cols-3">
        {plans.map((p) => <PlanCard key={p.id} plan={p} whatsapp={s.whatsapp} />)}
      </div>
      {s.club_terms_text && (
        <details className="mt-12 rounded-2xl border border-nude-dark bg-white p-6">
          <summary className="cursor-pointer text-lg font-semibold">Termos de adesão e regras</summary>
          <Markdown text={s.club_terms_text} className="mt-4 text-sm" />
        </details>
      )}
    </div>
  );
}
