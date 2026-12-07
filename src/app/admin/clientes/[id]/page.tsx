import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { Badge, Card, SubscriberBadge, buttonClass } from "@/components/ui/kit";
import { APPOINTMENT_STATUS, SUBSCRIPTION_STATUS } from "@/lib/status";
import { brl, fmtDate, fmtDateTime, fmtIsoDate, fmtPhone } from "@/lib/format";
import { waLink } from "@/lib/whatsapp";
import { ClientAdminForm } from "./client-form";

const ANAM_LABELS: Record<string, string> = {
  allergy_cyanoacrylate: "Alergia a cola/cianoacrilato", allergy_latex: "Alergia a látex", allergy_tape: "Alergia a esparadrapo",
  eye_sensitivity: "Sensibilidade ocular", contact_lenses: "Lentes de contato", recent_eye_surgery: "Cirurgia ocular recente",
  eye_infection: "Conjuntivite/blefarite", pregnant_or_breastfeeding: "Gestante/amamentando", rubs_eyes: "Coça os olhos",
};

export default async function ClientePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: c } = await supabase.from("profiles").select("*").eq("id", id).maybeSingle();
  if (!c) notFound();
  const [{ data: appts }, { data: anam }, { data: sub }, { data: consents }] = await Promise.all([
    supabase.from("appointments").select("id, starts_at, status, price_cents, discount_cents, paid_cents, subscription_id, late_cancel, services(name), locations(neighborhood)")
      .eq("client_id", id).order("starts_at", { ascending: false }).limit(100),
    supabase.from("anamneses").select("*").eq("client_id", id).order("filled_at", { ascending: false }).limit(1).maybeSingle(),
    supabase.from("subscriptions").select("id, status, next_billing_date, plans(name)").eq("client_id", id).neq("status", "cancelled").maybeSingle(),
    supabase.from("consents").select("type, version, accepted_at, ip, revoked_at").eq("client_id", id).order("accepted_at", { ascending: false }),
  ]);
  const done = (appts ?? []).filter((a) => a.status === "done");
  const spent = done.reduce((s, a) => s + (a.paid_cents ?? 0), 0);
  const plan = sub?.plans as unknown as { name: string } | null;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-3xl font-semibold">{c.full_name} {sub?.status === "active" && <SubscriberBadge />}</h1>
          <p className="text-sm text-ink/60">{fmtPhone(c.whatsapp)} · {c.email} · aniversário {fmtIsoDate(c.birth_date)}</p>
        </div>
        <div className="flex gap-2">
          <a href={waLink(c.whatsapp)} target="_blank" rel="noopener" className={buttonClass("secondary", "sm")}>WhatsApp</a>
          <a href={`/admin/agenda`} className={buttonClass("primary", "sm")}>Agendar</a>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-4">
        <Card className="p-4"><p className="text-xs text-ink/60">Atendimentos</p><p className="font-display text-3xl font-semibold">{done.length}</p></Card>
        <Card className="p-4"><p className="text-xs text-ink/60">Total gasto</p><p className="font-display text-3xl font-semibold">{brl(spent)}</p></Card>
        <Card className="p-4"><p className="text-xs text-ink/60">Faltas</p><p className={`font-display text-3xl font-semibold ${c.no_show_count ? "text-red-700" : ""}`}>{c.no_show_count}</p></Card>
        <Card className="p-4"><p className="text-xs text-ink/60">Cancel. tardios</p><p className="font-display text-3xl font-semibold">{c.late_cancel_count}</p></Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <h2 className="mb-3 text-xl font-semibold">Tags e observações</h2>
          <ClientAdminForm id={c.id} tags={c.tags} notes={c.admin_notes ?? ""} />
        </Card>
        <Card>
          <h2 className="mb-3 text-xl font-semibold">Anamnese</h2>
          {!anam ? <p className="text-sm text-amber-800">Não preenchida.</p> : (
            <div className="text-sm">
              <p className="mb-2 text-ink/60">Atualizada em {fmtDate(anam.filled_at)} · revisar em {fmtIsoDate(anam.review_due_at)}</p>
              <ul className="space-y-0.5">
                {Object.entries(ANAM_LABELS).map(([k, l]) => (
                  <li key={k} className={anam[k] ? "font-medium text-red-800" : "text-ink/50"}>{anam[k] ? "⚠ " : "— "}{l}: {anam[k] ? "sim" : "não"}</li>
                ))}
                {anam.allergy_other && <li className="font-medium text-red-800">⚠ Outras alergias: {anam.allergy_other}</li>}
                {anam.eye_drops_or_medication && <li>Medicação: {anam.eye_drops_or_medication}</li>}
                <li>Dorme: {anam.sleep_position}</li>
                {anam.notes && <li>Obs.: {anam.notes}</li>}
              </ul>
            </div>
          )}
        </Card>
      </div>

      {sub && (
        <Card>
          <h2 className="mb-1 text-xl font-semibold">Assinatura</h2>
          <p className="text-sm">{plan?.name} · <Badge className={SUBSCRIPTION_STATUS[sub.status].className}>{SUBSCRIPTION_STATUS[sub.status].label}</Badge> · próxima cobrança {fmtIsoDate(sub.next_billing_date)}</p>
        </Card>
      )}

      <Card>
        <h2 className="mb-3 text-xl font-semibold">Histórico de atendimentos</h2>
        <ul className="divide-y divide-nude-dark/50 text-sm">
          {(appts ?? []).map((a) => (
            <li key={a.id} className="flex items-center justify-between gap-2 py-2">
              <span>{fmtDateTime(a.starts_at)} · {(a.services as unknown as { name: string }).name} · {(a.locations as unknown as { neighborhood: string }).neighborhood}</span>
              <span className="flex items-center gap-2">
                {a.subscription_id ? <span className="text-xs text-gold">plano</span> : <span>{brl(a.paid_cents ?? a.price_cents - a.discount_cents)}</span>}
                <Badge className={APPOINTMENT_STATUS[a.status].className}>{APPOINTMENT_STATUS[a.status].label}{a.late_cancel ? " (tardio)" : ""}</Badge>
              </span>
            </li>
          ))}
        </ul>
      </Card>

      <Card>
        <h2 className="mb-2 text-xl font-semibold">Consentimentos (LGPD)</h2>
        <ul className="text-xs text-ink/70">
          {(consents ?? []).map((x, i) => <li key={i}>{x.type} v{x.version} — {fmtDateTime(x.accepted_at)} · IP {String(x.ip ?? "—")}{x.revoked_at ? ` · revogado em ${fmtDate(x.revoked_at)}` : ""}</li>)}
        </ul>
      </Card>
    </div>
  );
}
