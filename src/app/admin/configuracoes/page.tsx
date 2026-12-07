import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { SettingsForm } from "./settings-form";

export const metadata = { title: "Configurações" };

export default async function ConfiguracoesPage() {
  const supabase = await createClient();
  const { data: s } = await supabase.from("studio_settings").select("*").eq("id", 1).single();
  return (
    <div className="max-w-3xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-3xl font-semibold">Configurações</h1>
        <Link href="/admin/configuracoes/expediente" className="rounded-full bg-white px-4 py-2 text-sm">Unidades, horários e bloqueios →</Link>
      </div>
      <SettingsForm s={s} />
    </div>
  );
}
