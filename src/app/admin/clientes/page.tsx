import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { Badge, ButtonLink, Card, Input, SubscriberBadge } from "@/components/ui/kit";
import { displayEmail } from "@/lib/client-email";
import { fmtDate, fmtPhone } from "@/lib/format";

export const metadata = { title: "Clientes" };

export default async function ClientesPage({ searchParams }: { searchParams: Promise<{ q?: string; tag?: string }> }) {
  const { q = "", tag = "" } = await searchParams;
  const supabase = await createClient();
  let query = supabase.from("profiles").select("id, full_name, whatsapp, email, tags, no_show_count, created_at, birth_date, profile_completed_at")
    .eq("role", "client").is("deleted_at", null).order("full_name").limit(200);
  const term = q.trim().replace(/[%,()]/g, "");
  if (term) {
    const digits = term.replace(/\D/g, "");
    query = query.or([`full_name.ilike.%${term}%`, `email.ilike.%${term}%`, digits.length >= 4 ? `whatsapp.ilike.%${digits}%` : null].filter(Boolean).join(","));
  }
  if (tag) query = query.contains("tags", [tag]);
  const [{ data: clients }, { data: subs }, { data: last }] = await Promise.all([
    query,
    supabase.from("subscriptions").select("client_id, status").neq("status", "cancelled"),
    supabase.from("appointments").select("client_id, starts_at").eq("status", "done").order("starts_at", { ascending: false }).limit(5000),
  ]);
  const subOf = new Map((subs ?? []).map((s) => [s.client_id, s.status]));
  const lastVisit = new Map<string, string>();
  for (const a of last ?? []) if (!lastVisit.has(a.client_id)) lastVisit.set(a.client_id, a.starts_at);
  const allTags = [...new Set((clients ?? []).flatMap((c) => c.tags))].sort();

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-3xl font-semibold">Clientes <span className="text-lg text-ink/50">({clients?.length ?? 0})</span></h1>
        <ButtonLink href="/admin/clientes/nova" size="sm">+ Nova cliente</ButtonLink>
      </div>
      <form className="mb-4 flex flex-wrap gap-2">
        <Input name="q" defaultValue={q} placeholder="Buscar por nome, e-mail ou WhatsApp" className="max-w-sm" />
        {tag && <input type="hidden" name="tag" value={tag} />}
        <button className="min-h-12 rounded-full bg-ink px-5 text-sm text-white">Buscar</button>
      </form>
      <div className="mb-4 flex flex-wrap gap-1.5">
        <Link href="/admin/clientes" className={`rounded-full px-3 py-1 text-xs ${!tag ? "bg-ink text-white" : "bg-white"}`}>Todas</Link>
        {allTags.map((t) => <Link key={t} href={`/admin/clientes?tag=${encodeURIComponent(t)}`} className={`rounded-full px-3 py-1 text-xs ${tag === t ? "bg-ink text-white" : "bg-white"}`}>{t}</Link>)}
      </div>
      <Card className="divide-y divide-nude-dark/50 p-0">
        {(clients ?? []).map((c) => (
          <Link key={c.id} href={`/admin/clientes/${c.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-nude/40">
            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-1.5 font-medium">{c.full_name ?? c.email} {subOf.get(c.id) === "active" && <SubscriberBadge compact />}</p>
              <p className="truncate text-xs text-ink/60">{fmtPhone(c.whatsapp)} · {displayEmail(c.email)}</p>
            </div>
            <div className="hidden flex-wrap justify-end gap-1 sm:flex">
              {(c.tags as string[]).map((t) => <Badge key={t} className="border-nude-dark bg-nude/50">{t}</Badge>)}
              {!c.profile_completed_at && <Badge className="border-amber-200 bg-amber-50 text-amber-900">aceite pendente</Badge>}
              {c.no_show_count > 0 && <Badge className="border-red-200 bg-red-50 text-red-800">{c.no_show_count} falta(s)</Badge>}
            </div>
            <p className="w-24 shrink-0 text-right text-xs text-ink/55">{lastVisit.get(c.id) ? `últ. ${fmtDate(lastVisit.get(c.id)!)}` : "sem visitas"}</p>
          </Link>
        ))}
      </Card>
    </div>
  );
}
