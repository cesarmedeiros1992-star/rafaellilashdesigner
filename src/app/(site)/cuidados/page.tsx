import type { Metadata } from "next";
import { getSettings } from "@/lib/data";
import { PageTitle, ButtonLink } from "@/components/ui/kit";
import { Markdown } from "@/components/ui/markdown";

export const metadata: Metadata = { title: "Cuidados pós-aplicação" };

export default async function CuidadosPage() {
  const s = await getSettings();
  return (
    <div className="mx-auto max-w-2xl px-4 py-10">
      <PageTitle eyebrow="Para durar mais" title="Cuidados pós-aplicação" />
      <div className="rounded-3xl bg-white p-6 shadow-sm sm:p-8">
        <Markdown text={s.aftercare_text} />
      </div>
      <ButtonLink href="/agendar" size="lg" className="mt-8 w-full">Agendar manutenção</ButtonLink>
    </div>
  );
}
