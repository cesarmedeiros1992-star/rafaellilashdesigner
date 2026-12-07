import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

/** LGPD: exporta os dados da cliente logada (JSON). */
export async function GET() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return new NextResponse("Não autenticada", { status: 401 });
  const { data, error } = await supabase.rpc("export_my_data");
  if (error) return new NextResponse("Erro ao exportar", { status: 500 });
  return new NextResponse(JSON.stringify(data, null, 2), {
    headers: { "Content-Type": "application/json; charset=utf-8", "Content-Disposition": 'attachment; filename="meus-dados.json"' },
  });
}
