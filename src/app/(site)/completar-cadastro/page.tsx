import { fmtIsoDate, maskPhone } from "@/lib/format";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSessionProfile } from "@/lib/auth";
import { Card, PageTitle } from "@/components/ui/kit";
import { CompletarClient } from "./completar-client";

export const metadata: Metadata = { title: "Complete seu cadastro" };

export default async function CompletarCadastroPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  const profile = await getSessionProfile();
  if (!profile) redirect("/entrar");
  const dest = next?.startsWith("/") && !next.startsWith("//") ? next : "/minha-conta";
  if (profile.profile_completed_at) redirect(dest);
  return (
    <div className="mx-auto max-w-md px-4 py-10">
      <PageTitle eyebrow="Quase lá" title="Complete seu cadastro" subtitle="Leva menos de 1 minuto." />
      <Card className="p-6">
        <CompletarClient next={dest} defaultName={profile.full_name ?? ""}
          defaultWhatsapp={profile.whatsapp ? maskPhone(profile.whatsapp.replace(/^\+55/, "")) : ""}
          defaultBirthDate={profile.birth_date ? fmtIsoDate(profile.birth_date) : ""} />
      </Card>
    </div>
  );
}
