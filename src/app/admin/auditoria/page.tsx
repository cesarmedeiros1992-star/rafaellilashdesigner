import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { Card } from "@/components/ui/kit";
import { fmtDateTime } from "@/lib/format";

export const metadata = { title: "Auditoria" };

const ACTIONS: Record<string, string> = { INSERT: "criou", UPDATE: "alterou", DELETE: "excluiu" };

/** Registro de ações administrativas (gravado por triggers no banco; somente leitura). */
export default async function AuditoriaPage({ searchParams }: { searchParams: Promise<{ entidade?: string; p?: string }> }) {
  const sp = await searchParams;
  const page = Math.max(0, Number(sp.p) || 0);
  const supabase = await createClient();
  let q = supabase.from("audit_log").select("id, action, entity, entity_id, before, after, created_at, actor_id")
    .order("created_at", { ascending: false }).range(page * 50, page * 50 + 49);
  if (sp.entidade) q = q.eq("entity", sp.entidade);
  const { data: rows } = await q;
  // audit_log não tem FK para profiles (o registro sobrevive à exclusão da pessoa)
  const actorIds = [...new Set((rows ?? []).map((r) => r.actor_id).filter(Boolean))];
  const { data: actors } = actorIds.length ? await supabase.from("profiles").select("id, full_name").in("id", actorIds) : { data: [] };
  const actorName = (id: string | null) => (actors ?? []).find((a) => a.id === id)?.full_name ?? (id ? "Usuária removida" : "Sistema");

  const changed = (b: Record<string, unknown> | null, a: Record<string, unknown> | null) => {
    if (!b || !a) return [];
    return Object.keys(a).filter((k) => !["updated_at", "created_at"].includes(k) && JSON.stringify(a[k]) !== JSON.stringify(b[k]));
  };

  return (
    <div className="space-y-4">
      <h1 className="text-3xl font-semibold">Auditoria</h1>
      <p className="text-sm text-ink/60">Toda alteração feita por administradoras em agendamentos, valores, assinaturas, configurações e lançamentos fica registrada aqui.</p>
      <div className="flex flex-wrap gap-1.5 text-xs">
        {["", "appointments", "services", "plans", "subscriptions", "transactions", "studio_settings", "profiles"].map((e) => (
          <Link key={e} href={e ? `?entidade=${e}` : "?"} className={`rounded-full px-3 py-1 ${(sp.entidade ?? "") === e ? "bg-ink text-white" : "bg-white"}`}>{e || "tudo"}</Link>
        ))}
      </div>
      <Card className="divide-y divide-nude-dark/40 p-0 text-sm">
        {(rows ?? []).length === 0 && <p className="p-6 text-center text-ink/50">Nenhum registro.</p>}
        {(rows ?? []).map((r) => {
          const fields = changed(r.before as Record<string, unknown> | null, r.after as Record<string, unknown> | null);
          return (
            <details key={r.id} className="px-4 py-2.5">
              <summary className="cursor-pointer">
                <span className="text-xs text-ink/55">{fmtDateTime(r.created_at)}</span>{" · "}
                <strong>{actorName(r.actor_id)}</strong> {ACTIONS[r.action] ?? r.action} <em>{r.entity}</em>
                {fields.length > 0 && <span className="text-ink/60"> ({fields.slice(0, 4).join(", ")}{fields.length > 4 ? "…" : ""})</span>}
              </summary>
              <pre className="mt-2 max-h-72 overflow-auto rounded-lg bg-nude/40 p-2 text-[11px]">
                {JSON.stringify(fields.length ? Object.fromEntries(fields.map((k) => [k, { antes: (r.before as Record<string, unknown>)[k], depois: (r.after as Record<string, unknown>)[k] }])) : (r.after ?? r.before), null, 2)}
              </pre>
            </details>
          );
        })}
      </Card>
      <div className="flex justify-between text-sm">
        {page > 0 ? <Link href={`?${sp.entidade ? `entidade=${sp.entidade}&` : ""}p=${page - 1}`}>← mais recentes</Link> : <span />}
        {(rows?.length ?? 0) === 50 && <Link href={`?${sp.entidade ? `entidade=${sp.entidade}&` : ""}p=${page + 1}`}>mais antigos →</Link>}
      </div>
    </div>
  );
}
