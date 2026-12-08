"use client";
import { useState, useTransition } from "react";
import { Mail, ArrowLeft, Loader2 } from "lucide-react";
import { sendLoginCode, verifyLoginCode } from "@/app/actions/auth";
import { Alert, Button, Field, Input } from "@/components/ui/kit";

/**
 * Login sem senha: e-mail → código de 6 dígitos (o mesmo e-mail traz um link mágico).
 * Usado na página /entrar e dentro do agendamento.
 */
export function LoginFlow({ next = "/minha-conta", onDone }: {
  next?: string;
  onDone: (r: { needsProfile: boolean; isAdmin: boolean }) => void;
}) {
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [step, setStep] = useState<"email" | "code">("email");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const send = () =>
    start(async () => {
      setError(null);
      const r = await sendLoginCode(email, next);
      if (r.ok) setStep("code");
      else setError(r.error);
    });

  const verify = () =>
    start(async () => {
      setError(null);
      const r = await verifyLoginCode(email, code);
      if (r.ok && r.data) onDone(r.data);
      else if (!r.ok) setError(r.error);
    });

  if (step === "email") {
    return (
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); send(); }}>
        <Field label="Seu e-mail" htmlFor="login-email" hint="Enviaremos um link de acesso (e um código, se o e-mail trouxer). Não precisa de senha.">
          <Input id="login-email" type="email" inputMode="email" autoComplete="email" required placeholder="voce@email.com"
                 value={email} onChange={(e) => setEmail(e.target.value)} />
        </Field>
        {error && <Alert tone="error">{error}</Alert>}
        <Button type="submit" size="lg" className="w-full" disabled={pending}>
          {pending ? <Loader2 className="size-5 animate-spin" /> : <Mail className="size-5" />} Receber acesso por e-mail
        </Button>
      </form>
    );
  }
  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); verify(); }}>
      <p className="text-sm text-ink/70">
        Enviamos um e-mail para <strong>{email}</strong> (confira também o spam).
      </p>
      <Alert>
        <strong>Toque no link do e-mail</strong>, de preferência neste mesmo celular/navegador. Se o e-mail trouxer
        um código de 6 dígitos, você também pode digitá-lo abaixo.
      </Alert>
      <Field label="Código de 6 dígitos (se houver)" htmlFor="login-code">
        <Input id="login-code" inputMode="numeric" autoComplete="one-time-code" maxLength={8} required autoFocus
               className="text-center text-2xl tracking-[0.5em]" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} />
      </Field>
      {error && <Alert tone="error">{error}</Alert>}
      <Button type="submit" size="lg" className="w-full" disabled={pending || code.length < 6}>
        {pending && <Loader2 className="size-5 animate-spin" />} Entrar
      </Button>
      <div className="flex justify-between text-sm">
        <button type="button" className="inline-flex min-h-11 items-center gap-1 text-ink/70" onClick={() => { setStep("email"); setCode(""); }}>
          <ArrowLeft className="size-4" /> Trocar e-mail
        </button>
        <button type="button" className="min-h-11 font-medium text-brand" onClick={send} disabled={pending}>Reenviar e-mail</button>
      </div>
    </form>
  );
}
