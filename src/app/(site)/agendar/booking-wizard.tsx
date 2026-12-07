"use client";
import Link from "next/link";
import clsx from "clsx";
import { useEffect, useMemo, useState, useTransition } from "react";
import { ArrowLeft, Check, Clock, Copy, Crown, Loader2, MapPin, TriangleAlert, CalendarPlus } from "lucide-react";
import { bookAppointment, fetchQuote, whoAmI, type Quote } from "@/app/actions/booking";
import { SlotPicker } from "@/components/site/slot-picker";
import { LoginFlow } from "@/components/site/login-flow";
import { ProfileForm } from "@/components/site/profile-form";
import { Alert, Button, ButtonLink, Card, Textarea, buttonClass } from "@/components/ui/kit";
import { Markdown } from "@/components/ui/markdown";
import { brl, fmtDate, fmtTime, fmtWeekday, minutesLabel } from "@/lib/format";
import { googleCalendarUrl } from "@/lib/calendar";
import { waLink } from "@/lib/whatsapp";

type Loc = { id: string; name: string; neighborhood: string; city: string };
type Svc = { id: string; name: string; kind: string; category: string; price_cents: number; duration_min: number;
             description: string | null; locations: string[]; minTier: number | null };
type Who = Awaited<ReturnType<typeof whoAmI>>;
type Booked = { id: string; status: string; deposit_cents: number; used_credit: boolean };

const STEPS = ["Local", "Serviço", "Data e horário", "Confirmar"];

/** Fluxo: local → serviço → data → horário → confirmar (login e cadastro no próprio fluxo). */
export function BookingWizard(props: {
  locations: Loc[]; services: Svc[]; initialLocation: string | null; initialService: string | null;
  pixKey: string | null; pixHolder: string | null; whatsapp: string | null;
}) {
  const { locations, services } = props;
  const [locationId, setLocationId] = useState<string | null>(props.initialLocation);
  const [serviceId, setServiceId] = useState<string | null>(props.initialService);
  const [startsAt, setStartsAt] = useState<string | null>(null);
  const [step, setStep] = useState(() => (props.initialLocation ? (props.initialService ? 2 : 1) : 0));
  const [who, setWho] = useState<Who | null>(null);
  const [quote, setQuote] = useState<Quote | null>(null);
  const [useCredit, setUseCredit] = useState(true);
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<{ text: string; code?: string } | null>(null);
  const [booked, setBooked] = useState<Booked | null>(null);
  const [pending, start] = useTransition();

  const location = locations.find((l) => l.id === locationId) ?? null;
  const service = services.find((s) => s.id === serviceId) ?? null;
  const servicesHere = useMemo(() => services.filter((s) => !locationId || s.locations.includes(locationId)), [services, locationId]);

  const refreshWho = () => start(async () => setWho(await whoAmI()));
  useEffect(() => { refreshWho(); }, []);

  // Resumo (preço, sinal, saldo do plano) sempre que muda serviço/horário ou a cliente entra
  useEffect(() => {
    if (step !== 3 || !serviceId) return;
    start(async () => setQuote(await fetchQuote(serviceId, startsAt ?? undefined)));
  }, [step, serviceId, startsAt, who?.loggedIn]);

  const go = (n: number) => { setError(null); setStep(n); window.scrollTo({ top: 0, behavior: "smooth" }); };

  const confirm = () =>
    start(async () => {
      if (!locationId || !serviceId || !startsAt) return;
      setError(null);
      const r = await bookAppointment({ locationId, serviceId, startsAt, useCredit: !!quote?.covered_by_plan && quote.subscription_status === "active" && quote.credits_available > 0 && useCredit,
        notes });
      if (r.ok && r.data) setBooked(r.data);
      else if (!r.ok) {
        setError({ text: r.error, code: r.code });
        if (r.code === "SLOT_TAKEN" || r.code === "SLOT_UNAVAILABLE") { setStartsAt(null); setStep(2); }
      }
    });

  if (booked && service && location && startsAt) {
    return <Success booked={booked} service={service} location={location} startsAt={startsAt} props={props} hasAnamnesis={who?.loggedIn ? who.hasAnamnesis : true} />;
  }

  return (
    <div>
      {/* Progresso */}
      <ol className="mb-6 flex items-center gap-2 text-xs" aria-label="Etapas">
        {STEPS.map((label, i) => (
          <li key={label} className="flex flex-1 flex-col gap-1">
            <span className={clsx("h-1.5 rounded-full", i <= step ? "bg-brand" : "bg-nude-dark")} />
            <span className={clsx("hidden sm:block", i === step ? "font-semibold text-ink" : "text-ink/50")}>{label}</span>
          </li>
        ))}
      </ol>
      {step > 0 && (
        <button type="button" onClick={() => go(step - 1)} className="mb-3 inline-flex min-h-11 items-center gap-1 text-sm text-ink/70">
          <ArrowLeft className="size-4" /> Voltar
        </button>
      )}
      {error && <Alert tone="error" className="mb-4">{error.text}</Alert>}

      {step === 0 && (
        <section>
          <h1 className="mb-4 text-3xl font-semibold">Onde você quer ser atendida?</h1>
          <div className="grid gap-3">
            {locations.map((l) => (
              <button key={l.id} type="button" onClick={() => { setLocationId(l.id); setStartsAt(null);
                if (serviceId && !services.find((s) => s.id === serviceId)?.locations.includes(l.id)) setServiceId(null);
                go(serviceId ? 2 : 1); }}
                className={clsx("flex items-center gap-4 rounded-2xl border bg-white p-5 text-left transition-colors hover:border-brand",
                  l.id === locationId ? "border-brand ring-2 ring-brand/20" : "border-nude-dark")}>
                <MapPin className="size-7 shrink-0 text-brand" />
                <span>
                  <span className="block text-xl font-semibold">{l.neighborhood}</span>
                  <span className="text-sm text-ink/60">{l.city}</span>
                </span>
              </button>
            ))}
          </div>
        </section>
      )}

      {step === 1 && (
        <section>
          <h1 className="mb-1 text-3xl font-semibold">Qual serviço?</h1>
          <p className="mb-4 text-sm text-ink/60">{location?.neighborhood} · {location?.city}</p>
          <div className="grid gap-2">
            {servicesHere.map((s) => (
              <button key={s.id} type="button" onClick={() => { setServiceId(s.id); setStartsAt(null); go(2); }}
                className={clsx("flex items-center justify-between gap-3 rounded-2xl border bg-white p-4 text-left hover:border-brand",
                  s.id === serviceId ? "border-brand" : "border-nude-dark")}>
                <span className="min-w-0">
                  <span className="block font-semibold">{s.name}</span>
                  <span className="flex items-center gap-1 text-sm text-ink/60"><Clock className="size-3.5" /> {minutesLabel(s.duration_min)} · {s.category}</span>
                </span>
                <span className="shrink-0 text-right text-sm font-semibold">{s.minTier ? <>a partir de<br />{brl(s.minTier)}</> : brl(s.price_cents)}</span>
              </button>
            ))}
          </div>
        </section>
      )}

      {step === 2 && locationId && serviceId && (
        <section>
          <h1 className="mb-1 text-3xl font-semibold">Escolha o horário</h1>
          <p className="mb-5 text-sm text-ink/60">{service?.name} · {minutesLabel(service?.duration_min ?? 0)} · {location?.neighborhood}</p>
          <SlotPicker locationId={locationId} serviceId={serviceId} value={startsAt} onChange={setStartsAt} />
          <Button size="lg" className="mt-6 w-full" disabled={!startsAt} onClick={() => go(3)}>Continuar</Button>
        </section>
      )}

      {step === 3 && service && location && startsAt && (
        <section className="space-y-4">
          <h1 className="text-3xl font-semibold">Confirme seu horário</h1>
          <Card className="space-y-1">
            <p className="text-lg font-semibold">{service.name}</p>
            <p className="capitalize text-ink/80">{fmtWeekday(startsAt)}, {fmtDate(startsAt)} às <strong>{fmtTime(startsAt)}</strong></p>
            <p className="text-sm text-ink/60">{location.name} — {location.neighborhood}, {location.city}</p>
          </Card>

          {!who ? (
            <p className="flex items-center gap-2 text-sm text-ink/60"><Loader2 className="size-4 animate-spin" /> Carregando…</p>
          ) : !who.loggedIn ? (
            <Card>
              <h2 className="mb-1 text-xl font-semibold">Identifique-se para confirmar</h2>
              <p className="mb-4 text-sm text-ink/60">Primeira vez? A conta é criada na hora.</p>
              <LoginFlow next="/agendar" onDone={() => refreshWho()} />
            </Card>
          ) : !who.profileComplete ? (
            <Card>
              <h2 className="mb-4 text-xl font-semibold">Complete seu cadastro</h2>
              <ProfileForm defaultName={who.name} onDone={() => refreshWho()} />
            </Card>
          ) : (
            <>
              {!quote ? (
                <p className="flex items-center gap-2 text-sm text-ink/60"><Loader2 className="size-4 animate-spin" /> Calculando valores…</p>
              ) : (
                <QuoteBox quote={quote} service={service} useCredit={useCredit} setUseCredit={setUseCredit} />
              )}
              <div>
                <label htmlFor="notes" className="mb-1.5 block text-sm font-medium text-ink/80">Observações (opcional)</label>
                <Textarea id="notes" rows={2} maxLength={500} value={notes} onChange={(e) => setNotes(e.target.value)}
                  placeholder="Ex.: primeira vez, quero um efeito mais natural…" />
              </div>
              {error?.code === "SUBSCRIPTION_NOT_ACTIVE" && (
                <Link href="/minha-conta/assinatura" className={buttonClass("gold", "md", "w-full")}>Regularizar minha assinatura</Link>
              )}
              <Button size="lg" className="w-full" onClick={confirm} disabled={pending || !quote}>
                {pending ? <Loader2 className="size-5 animate-spin" /> : <Check className="size-5" />} Confirmar agendamento
              </Button>
            </>
          )}
        </section>
      )}
    </div>
  );
}

function QuoteBox({ quote, service, useCredit, setUseCredit }: { quote: Quote; service: Svc; useCredit: boolean; setUseCredit: (v: boolean) => void }) {
  const usingCredit = quote.covered_by_plan && quote.subscription_status === "active" && useCredit && quote.credits_available > 0;
  const total = quote.price_cents - quote.discount_cents;
  // Assinante que preferiu não usar a sessão paga sinal como avulsa
  const deposit = usingCredit ? 0 : quote.deposit_cents || (quote.deposit_enabled ? Math.round((total * quote.deposit_percent) / 100) : 0);
  return (
    <div className="space-y-3">
      {quote.covered_by_plan && quote.subscription_status === "active" && (
        <div className="rounded-2xl border border-gold/60 bg-gradient-to-br from-[#fbf3e4] to-white p-4">
          <p className="flex items-center gap-2 font-semibold text-ink"><Crown className="size-5 text-gold" /> {quote.plan_name}</p>
          <p className="mt-1 text-sm">
            Você tem <strong>{quote.credits_available} de {quote.credits_total}</strong> sessão(ões) disponível(is) neste ciclo.
          </p>
          {quote.credits_available > 0 ? (
            <label className="mt-2 flex min-h-11 items-center gap-3 text-sm">
              <input type="checkbox" className="size-5 accent-[var(--brand-accent)]" checked={useCredit} onChange={(e) => setUseCredit(e.target.checked)} />
              Usar 1 sessão do meu plano (sem custo e sem sinal)
            </label>
          ) : (
            <p className="mt-1 text-sm text-ink/70">Sem sessões para essa data: o atendimento será cobrado à parte.</p>
          )}
        </div>
      )}
      {quote.covered_by_plan && quote.subscription_status && quote.subscription_status !== "active" && (
        <Alert tone="warning">Sua assinatura está com pagamento pendente. As sessões do plano ficam bloqueadas até a regularização; você pode agendar como avulsa.</Alert>
      )}
      {service.kind === "maintenance" && quote.needs_new_application && (
        <Alert tone="warning">
          <span className="flex gap-2"><TriangleAlert className="size-4 shrink-0" />
            {quote.days_since_last == null
              ? "Não encontramos uma aplicação recente sua. Se faz mais de " + quote.maintenance_max_days + " dias, pode ser necessária uma nova aplicação em vez de manutenção."
              : `Seu último atendimento foi há ${quote.days_since_last} dias. Depois de ${quote.maintenance_max_days} dias pode ser necessária uma nova aplicação em vez de manutenção.`}
          </span>
        </Alert>
      )}
      <Card className="space-y-1.5 text-sm">
        {usingCredit ? (
          <div className="flex justify-between text-base"><span>Valor</span><span className="font-semibold text-emerald-700">Incluso no plano</span></div>
        ) : (
          <>
            <div className="flex justify-between"><span>Valor do serviço</span><span>{brl(quote.price_cents)}</span></div>
            {quote.discount_cents > 0 && <div className="flex justify-between text-emerald-700"><span>Desconto de assinante</span><span>− {brl(quote.discount_cents)}</span></div>}
            <div className="flex justify-between border-t border-nude-dark pt-1.5 text-base font-semibold"><span>Total</span><span>{brl(total)}</span></div>
            {deposit > 0 && (
              <p className="rounded-lg bg-nude/60 p-2">
                Para garantir o horário, pague um <strong>sinal de {brl(deposit)}</strong> ({quote.deposit_percent}%) via Pix.
                O restante é pago no dia. O horário é confirmado assim que o sinal for validado.
              </p>
            )}
          </>
        )}
      </Card>
      <details className="rounded-2xl border border-nude-dark bg-white p-4 text-sm" open>
        <summary className="cursor-pointer font-semibold">Política de cancelamento</summary>
        <Markdown text={quote.cancellation_policy} className="mt-2" />
      </details>
    </div>
  );
}

function Success({ booked, service, location, startsAt, props, hasAnamnesis }: {
  booked: Booked; service: Svc; location: Loc; startsAt: string; hasAnamnesis: boolean;
  props: { pixKey: string | null; pixHolder: string | null; whatsapp: string | null };
}) {
  const [copied, setCopied] = useState(false);
  const end = new Date(new Date(startsAt).getTime() + service.duration_min * 60000).toISOString();
  const confirmed = booked.status === "confirmed";
  const when = `${fmtDate(startsAt)} às ${fmtTime(startsAt)}`;
  return (
    <div className="space-y-5 text-center">
      <div className={clsx("mx-auto grid size-16 place-items-center rounded-full", confirmed ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-700")}>
        <Check className="size-8" />
      </div>
      <h1 className="text-3xl font-semibold">{confirmed ? "Horário confirmado!" : "Pedido enviado!"}</h1>
      <p className="text-ink/70">
        {service.name} · <span className="capitalize">{fmtWeekday(startsAt)}</span>, {when}<br />{location.neighborhood}, {location.city}
      </p>
      {!confirmed && (
        <Alert tone="info" className="text-left">
          Seu pedido está <strong>aguardando aprovação</strong>. Você recebe uma mensagem assim que for confirmado.
        </Alert>
      )}
      {booked.deposit_cents > 0 && props.pixKey && (
        <Card className="space-y-3 text-left">
          <p className="font-semibold">Sinal: {brl(booked.deposit_cents)} via Pix</p>
          <div className="flex items-center gap-2 rounded-xl bg-nude/60 p-3">
            <code className="min-w-0 flex-1 truncate text-base">{props.pixKey}</code>
            <Button size="sm" variant="secondary" onClick={() => { navigator.clipboard?.writeText(props.pixKey!); setCopied(true); }}>
              <Copy className="size-4" /> {copied ? "Copiado" : "Copiar"}
            </Button>
          </div>
          {props.pixHolder && <p className="text-xs text-ink/60">Favorecida: {props.pixHolder}</p>}
          <a target="_blank" rel="noopener" className={buttonClass("secondary", "md", "w-full")}
             href={waLink(props.whatsapp, `Oi! Segue o comprovante do sinal (${brl(booked.deposit_cents)}) do meu horário de ${service.name} em ${when}.`)}>
            Enviar comprovante no WhatsApp
          </a>
        </Card>
      )}
      {!hasAnamnesis && (
        <Alert tone="warning" className="text-left">
          Antes do primeiro atendimento, preencha sua <strong>ficha de anamnese</strong> (2 minutos).
          <ButtonLink href="/anamnese" size="sm" className="mt-2">Preencher agora</ButtonLink>
        </Alert>
      )}
      <div className="grid gap-2 sm:grid-cols-2">
        <a target="_blank" rel="noopener" className={buttonClass("secondary", "md")}
           href={googleCalendarUrl({ title: `${service.name} — Rafaelli Lash`, start: startsAt, end, location: `${location.neighborhood}, ${location.city}` })}>
          <CalendarPlus className="size-4" /> Google Agenda
        </a>
        <a className={buttonClass("secondary", "md")} href={`/api/ics/${booked.id}`}><CalendarPlus className="size-4" /> Calendário (.ics)</a>
      </div>
      <ButtonLink href="/minha-conta" variant="ghost" className="w-full">Ver meus agendamentos</ButtonLink>
    </div>
  );
}
