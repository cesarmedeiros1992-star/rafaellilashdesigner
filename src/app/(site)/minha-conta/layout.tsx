import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { SubscriberBadge } from "@/components/ui/kit";
import { AccountTabs } from "./tabs";
import { firstName } from "@/lib/format";

export default async function MinhaContaLayout({ children }: { children: React.ReactNode }) {
  const profile = await requireProfile("/minha-conta");
  const supabase = await createClient();
  const { data: sub } = await supabase.from("subscriptions").select("status").eq("client_id", profile.id).neq("status", "cancelled").maybeSingle();
  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-gold">Minha conta</p>
          <h1 className="flex items-center gap-2 text-3xl font-semibold">
            Olá, {firstName(profile.full_name)} {sub?.status === "active" && <SubscriberBadge />}
          </h1>
        </div>
        <form action="/auth/sair" method="post">
          <button className="min-h-11 rounded-full px-4 text-sm text-ink/60 hover:bg-nude">Sair</button>
        </form>
      </div>
      <AccountTabs />
      <div className="mt-6">{children}</div>
    </div>
  );
}
