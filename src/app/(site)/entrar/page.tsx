import type { Metadata } from "next";
import { Card, PageTitle } from "@/components/ui/kit";
import { EntrarClient } from "./entrar-client";

export const metadata: Metadata = { title: "Entrar" };

export default async function EntrarPage({ searchParams }: { searchParams: Promise<{ next?: string; erro?: string }> }) {
  const { next, erro } = await searchParams;
  return (
    <div className="mx-auto max-w-md px-4 py-10">
      <PageTitle eyebrow="Bem-vinda" title="Entrar ou criar conta" subtitle="Use seu e-mail. Sem senha para decorar." />
      <Card className="p-6">
        <EntrarClient next={next ?? "/minha-conta"} linkError={erro === "link"} />
      </Card>
    </div>
  );
}
