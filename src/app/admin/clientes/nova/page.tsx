import { Card } from "@/components/ui/kit";
import { NovaClienteClient } from "./client";

export const metadata = { title: "Nova cliente" };

export default function NovaClientePage() {
  return (
    <div className="max-w-xl">
      <h1 className="mb-1 text-3xl font-semibold">Nova cliente</h1>
      <p className="mb-4 text-sm text-ink/60">Para quem marca pelo WhatsApp ou pessoalmente. Depois de cadastrar, você já pode agendar.</p>
      <Card><NovaClienteClient /></Card>
    </div>
  );
}
