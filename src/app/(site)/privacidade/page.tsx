import type { Metadata } from "next";
import { getSettings } from "@/lib/data";
import { Markdown } from "@/components/ui/markdown";

export const metadata: Metadata = { title: "Política de privacidade" };

export default async function PrivacidadePage() {
  const s = await getSettings();
  return (
    <div className="mx-auto max-w-2xl px-4 py-10">
      <div className="rounded-3xl bg-white p-6 shadow-sm sm:p-8">
        <Markdown text={s.privacy_policy_text} />
        <p className="mt-6 text-xs text-ink/50">Versão {s.privacy_policy_version}</p>
      </div>
    </div>
  );
}
