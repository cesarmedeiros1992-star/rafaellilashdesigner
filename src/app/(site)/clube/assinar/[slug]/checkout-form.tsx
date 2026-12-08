"use client";
import clsx from "clsx";
import { useState, useTransition } from "react";
import { CreditCard, Loader2, Lock, QrCode } from "lucide-react";
import { startClubCheckout } from "@/app/actions/club";
import { Alert, Button, Checkbox, Field, Input } from "@/components/ui/kit";
import { isValidCpf, maskCpf } from "@/lib/format";

const METHODS = [
  { id: "CREDIT_CARD" as const, icon: CreditCard, title: "Cartão de crédito", text: "Cobrado automaticamente todo mês. Você não precisa lembrar de pagar." },
  { id: "PIX" as const, icon: QrCode, title: "Pix", text: "Todo mês você recebe um Pix para pagar (por e-mail e aqui em Minha conta)." },
];

export function CheckoutForm({ planId, defaultCpf, priceLabel }: { planId: string; defaultCpf: string; priceLabel: string }) {
  const [cpf, setCpf] = useState(defaultCpf);
  const [method, setMethod] = useState<"CREDIT_CARD" | "PIX">("CREDIT_CARD");
  const [accept, setAccept] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [redirecting, setRedirecting] = useState(false);
  const cpfError = cpf.replace(/\D/g, "").length === 11 && !isValidCpf(cpf) ? "CPF inválido. Confira os números." : undefined;

  const submit = () => {
    setError(null);
    if (!isValidCpf(cpf)) return setError("Informe um CPF válido.");
    if (!accept) return setError("É preciso aceitar os termos do Clube.");
    start(async () => {
      const r = await startClubCheckout({ planId, cpf, method, acceptTerms: true });
      if (!r.ok) return setError(r.error);
      setRedirecting(true);
      window.location.href = r.data!.url;
    });
  };

  return (
    <div className="mt-6 space-y-5">
      <Field label="CPF" htmlFor="cpf" hint="Exigido para emitir a cobrança. Fica guardado com segurança." error={cpfError}>
        <Input id="cpf" inputMode="numeric" autoComplete="off" placeholder="000.000.000-00" value={cpf}
          onChange={(e) => setCpf(maskCpf(e.target.value))} />
      </Field>

      <fieldset>
        <legend className="mb-2 text-sm font-semibold text-ink/80">Forma de pagamento</legend>
        <div className="grid gap-2">
          {METHODS.map((m) => (
            <label key={m.id} className={clsx("flex cursor-pointer items-start gap-3 rounded-2xl border bg-white p-4",
              method === m.id ? "border-brand ring-2 ring-brand/30" : "border-nude-dark")}>
              <input type="radio" name="method" className="mt-1 accent-[var(--brand-primary)]" checked={method === m.id} onChange={() => setMethod(m.id)} />
              <m.icon className="mt-0.5 size-5 shrink-0 text-brand" aria-hidden />
              <span><span className="block font-semibold">{m.title}</span><span className="text-sm text-ink/70">{m.text}</span></span>
            </label>
          ))}
        </div>
      </fieldset>

      <Checkbox checked={accept} onChange={(e) => setAccept(e.target.checked)}
        label={<>Li e aceito os <a href="#termos" className="font-medium text-brand underline">termos do Clube</a>. Sei que a cobrança de {priceLabel} é mensal e que posso cancelar quando quiser, sem multa.</>} />

      {error && <Alert tone="error">{error}</Alert>}

      <Button size="lg" className="w-full" onClick={submit} disabled={pending || redirecting}>
        {pending || redirecting ? <Loader2 className="size-5 animate-spin" /> : <Lock className="size-5" />}
        {redirecting ? "Abrindo pagamento seguro…" : `Ir para o pagamento (${priceLabel}/mês)`}
      </Button>
      <p className="text-center text-xs text-ink/55">
        O pagamento é feito na página segura do Asaas. Os dados do seu cartão não passam pelo nosso site.
        A assinatura é ativada assim que o pagamento é confirmado.
      </p>
    </div>
  );
}
