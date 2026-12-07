import type { Metadata } from "next";
import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getSettings } from "@/lib/data";
import { PageTitle } from "@/components/ui/kit";
import { AnamnesisForm } from "./anamnesis-form";
import { fmtDate } from "@/lib/format";

export const metadata: Metadata = { title: "Ficha de anamnese" };

export default async function AnamnesePage() {
  const profile = await requireProfile("/anamnese");
  const supabase = await createClient();
  const [{ data: last }, s] = await Promise.all([
    supabase.from("anamneses").select("*").eq("client_id", profile.id).order("filled_at", { ascending: false }).limit(1).maybeSingle(),
    getSettings(),
  ]);
  return (
    <div className="mx-auto max-w-xl px-4 py-8">
      <PageTitle eyebrow="Sua segurança" title="Ficha de anamnese"
        subtitle={last ? `Última atualização em ${fmtDate(last.filled_at)}. Revise se algo mudou.` : "Responda antes do seu primeiro atendimento. Leva 2 minutos."} />
      <AnamnesisForm initial={last ?? null} term={s.anamnesis_term_text} />
    </div>
  );
}
