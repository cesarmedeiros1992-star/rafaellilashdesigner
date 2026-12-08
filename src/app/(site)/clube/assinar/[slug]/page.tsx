import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Crown } from "lucide-react";
import { requireProfile } from "@/lib/auth";
import { getPlans, getSettings } from "@/lib/data";
import { createClient } from "@/lib/supabase/server";
import { isAsaasConfigured } from "@/lib/asaas";
import { Alert, ButtonLink, Card, buttonClass } from "@/components/ui/kit";
import { Markdown } from "@/components/ui/markdown";
import { brl, maskCpf } from "@/lib/format";
import { waLink } from "@/lib/whatsapp";
import { CheckoutForm } from "./checkout-form";

export const metadata: Metadata = { title: "Assinar o Clube" };

export default async function AssinarPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const profile = await requireProfile(`/clube/assinar/${slug}`);
  const [plans, s] = await Promise.all([getPlans(), getSettings()]);
  const plan = plans.find((p) => p.slug === slug);
  if (!plan) notFound();

  const supabase = await createClient();
  const { data: live } = await supabase.from("subscriptions").select("status, plans(name)")
    .eq("client_id", profile.id).neq("status", "cancelled").maybeSingle();

  const items = [
    `${plan.sessions_per_cycle} manutenç${plan.sessions_per_cycle > 1 ? "ões" : "ão"} por mês`,
    ...(plan.extras_per_cycle > 0 ? [`${plan.extras_per_cycle} serviço extra por mês`] : []),
    "Sem sinal para agendar e prioridade na agenda",
  ];

  return (
    <div className="mx-auto max-w-xl px-4 py-10">
      <p className="text-sm"><Link href="/clube" className="text-brand">← Planos</Link></p>
      <h1 className="mt-2 flex items-center gap-2 text-3xl font-semibold"><Crown className="size-7 text-gold" /> {plan.name}</h1>

      <Card className="mt-4 border-gold/60 bg-gradient-to-br from-[#fbf3e4] to-white">
        <p><span className="font-display text-4xl font-semibold">{brl(plan.price_cents)}</span><span className="text-sm text-ink/60">/mês</span></p>
        <ul className="mt-3 list-inside list-disc text-sm text-ink/80">{items.map((i) => <li key={i}>{i}</li>)}</ul>
        <p className="mt-3 rounded-xl bg-white/70 px-3 py-2 text-sm">
          <strong>Mensal, sem fidelidade e sem multa.</strong> Cancele quando quiser em Minha conta: as sessões já pagas valem até o fim do mês.
        </p>
      </Card>

      {live && live.status !== "awaiting_payment" ? (
        <Alert tone="info" className="mt-6">
          Você já tem uma assinatura ({(live.plans as unknown as { name: string }).name}).
          <div className="mt-3"><ButtonLink href="/minha-conta/assinatura">Ver minha assinatura</ButtonLink></div>
        </Alert>
      ) : !isAsaasConfigured() ? (
        <Alert tone="info" className="mt-6">
          A assinatura online estará disponível em breve. Por enquanto, fale com a gente:
          <div className="mt-3">
            <a className={buttonClass("primary")} target="_blank" rel="noopener" href={waLink(s.whatsapp, `Oi, Rafaelli! Quero assinar o ${plan.name} 👑`)}>Assinar pelo WhatsApp</a>
          </div>
        </Alert>
      ) : (
        <>
          {live?.status === "awaiting_payment" && (
            <Alert tone="warning" className="mt-6">Você começou uma assinatura e o pagamento ainda não foi concluído. Continue abaixo.</Alert>
          )}
          <CheckoutForm planId={plan.id} defaultCpf={profile.cpf ? maskCpf(profile.cpf) : ""} priceLabel={brl(plan.price_cents)} />
        </>
      )}

      {s.club_terms_text && (
        <details id="termos" className="mt-8 rounded-2xl border border-nude-dark bg-white p-5">
          <summary className="cursor-pointer font-semibold">Termos de adesão ao Clube</summary>
          <Markdown text={s.club_terms_text} className="mt-3 text-sm" />
        </details>
      )}
    </div>
  );
}
