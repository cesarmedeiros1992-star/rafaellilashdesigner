import { requireProfile } from "@/lib/auth";
import { Card } from "@/components/ui/kit";
import { fmtIsoDate, fmtPhone } from "@/lib/format";
import { MyDataForm, DeleteAccount } from "./forms";
import Link from "next/link";

export default async function DadosPage() {
  const p = await requireProfile();
  return (
    <div className="space-y-4">
      <Card>
        <h3 className="mb-4 text-xl font-semibold">Meus dados</h3>
        <MyDataForm initial={{ fullName: p.full_name ?? "", whatsapp: fmtPhone(p.whatsapp), birthDate: fmtIsoDate(p.birth_date), marketing: p.marketing_opt_in }} email={p.email} />
      </Card>
      <Card>
        <h3 className="text-xl font-semibold">Ficha de anamnese</h3>
        <p className="mt-1 text-sm text-ink/70">Mantenha suas informações de saúde atualizadas.</p>
        <Link href="/anamnese" className="mt-3 inline-flex min-h-11 items-center font-medium text-brand">Revisar minha ficha →</Link>
      </Card>
      <Card>
        <h3 className="text-xl font-semibold">Privacidade (LGPD)</h3>
        <p className="mt-1 text-sm text-ink/70">Baixe uma cópia de todos os seus dados ou exclua sua conta.</p>
        <a href="/api/minha-conta/exportar" className="mt-3 inline-flex min-h-11 items-center font-medium text-brand">Baixar meus dados (JSON) →</a>
        <DeleteAccount />
      </Card>
    </div>
  );
}
