"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Loader2 } from "lucide-react";
import clsx from "clsx";
import { submitAnamnesis, type AnamnesisInput } from "@/app/actions/account";
import { Alert, Button, Card, Checkbox, Input, Textarea } from "@/components/ui/kit";

type YesNoKey = "allergy_cyanoacrylate" | "allergy_latex" | "allergy_tape" | "eye_sensitivity" | "contact_lenses"
  | "recent_eye_surgery" | "eye_infection" | "pregnant_or_breastfeeding" | "rubs_eyes";

const QUESTIONS: { key: YesNoKey; label: string }[] = [
  { key: "allergy_cyanoacrylate", label: "Tem alergia a cola de cílios ou cianoacrilato (ex.: Super Bonder)?" },
  { key: "allergy_latex", label: "Tem alergia a látex?" },
  { key: "allergy_tape", label: "Tem alergia a esparadrapo ou fita micropore?" },
  { key: "eye_sensitivity", label: "Tem sensibilidade nos olhos (ardência, lacrimejamento frequente)?" },
  { key: "contact_lenses", label: "Usa lentes de contato?" },
  { key: "recent_eye_surgery", label: "Fez cirurgia nos olhos nos últimos 6 meses?" },
  { key: "eye_infection", label: "Está com conjuntivite, blefarite ou outra inflamação nos olhos?" },
  { key: "pregnant_or_breastfeeding", label: "Está gestante ou amamentando?" },
  { key: "rubs_eyes", label: "Costuma coçar ou esfregar os olhos?" },
];

export function AnamnesisForm({ initial, term }: { initial: Partial<Record<string, unknown>> | null; term: string }) {
  const router = useRouter();
  const [answers, setAnswers] = useState<Record<YesNoKey, boolean | null>>(() =>
    Object.fromEntries(QUESTIONS.map((q) => [q.key, initial ? Boolean(initial[q.key]) : null])) as Record<YesNoKey, boolean | null>);
  const [allergyOther, setAllergyOther] = useState(String(initial?.allergy_other ?? ""));
  const [meds, setMeds] = useState(String(initial?.eye_drops_or_medication ?? ""));
  const [sleep, setSleep] = useState(String(initial?.sleep_position ?? ""));
  const [notes, setNotes] = useState(String(initial?.notes ?? ""));
  const [accept, setAccept] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [pending, start] = useTransition();

  const unanswered = QUESTIONS.filter((q) => answers[q.key] === null).length;

  const submit = () => start(async () => {
    setError(null);
    if (unanswered > 0) return setError(`Responda todas as perguntas (faltam ${unanswered}).`);
    if (!sleep) return setError("Informe a posição em que costuma dormir.");
    const payload = { ...answers, allergy_other: allergyOther, eye_drops_or_medication: meds, sleep_position: sleep,
                      notes, accept_term: accept } as unknown as AnamnesisInput;
    const r = await submitAnamnesis(payload);
    if (r.ok) { setDone(true); router.refresh(); } else setError(r.error);
  });

  if (done) {
    return (
      <Alert tone="success">
        Ficha salva! Obrigada 💕 <button className="ml-2 font-semibold underline" onClick={() => router.push("/minha-conta")}>Ir para minha conta</button>
      </Alert>
    );
  }

  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); submit(); }}>
      <Card className="divide-y divide-nude-dark/60 p-0">
        {QUESTIONS.map((q) => (
          <fieldset key={q.key} className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center sm:justify-between">
            <legend className="sr-only">{q.label}</legend>
            <span className="text-sm leading-snug" aria-hidden>{q.label}</span>
            <div className="flex shrink-0 gap-2">
              {[true, false].map((v) => (
                <button key={String(v)} type="button" aria-pressed={answers[q.key] === v}
                  onClick={() => setAnswers((a) => ({ ...a, [q.key]: v }))}
                  className={clsx("min-h-11 min-w-16 rounded-full border px-4 text-sm font-medium",
                    answers[q.key] === v ? (v ? "border-brand bg-brand text-white" : "border-ink bg-ink text-white") : "border-nude-dark bg-white")}>
                  {v ? "Sim" : "Não"}
                </button>
              ))}
            </div>
          </fieldset>
        ))}
      </Card>
      <div>
        <label htmlFor="other" className="mb-1.5 block text-sm font-medium">Outras alergias</label>
        <Input id="other" value={allergyOther} onChange={(e) => setAllergyOther(e.target.value)} placeholder="Deixe em branco se não tiver" />
      </div>
      <div>
        <label htmlFor="meds" className="mb-1.5 block text-sm font-medium">Usa colírios ou medicamentos? Quais?</label>
        <Input id="meds" value={meds} onChange={(e) => setMeds(e.target.value)} />
      </div>
      <fieldset>
        <legend className="mb-1.5 block text-sm font-medium">Posição em que costuma dormir</legend>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {[["costas", "De costas"], ["lado", "De lado"], ["brucos", "De bruços"], ["varia", "Varia"]].map(([v, l]) => (
            <button key={v} type="button" aria-pressed={sleep === v} onClick={() => setSleep(v)}
              className={clsx("min-h-11 rounded-xl border text-sm font-medium", sleep === v ? "border-brand bg-brand text-white" : "border-nude-dark bg-white")}>{l}</button>
          ))}
        </div>
      </fieldset>
      <div>
        <label htmlFor="notes" className="mb-1.5 block text-sm font-medium">Algo mais que devemos saber?</label>
        <Textarea id="notes" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
      </div>
      <Card className="bg-nude/40 text-sm">
        <p className="mb-2 font-semibold">Termo de consentimento e responsabilidade</p>
        <p className="text-ink/80">{term}</p>
        <Checkbox className="mt-3" checked={accept} onChange={(e) => setAccept(e.target.checked)}
          label="Li e aceito o termo. Declaro que as informações são verdadeiras." />
      </Card>
      {error && <Alert tone="error">{error}</Alert>}
      <Button type="submit" size="lg" className="w-full" disabled={pending || !accept}>
        {pending && <Loader2 className="size-5 animate-spin" />} Salvar ficha
      </Button>
    </form>
  );
}
