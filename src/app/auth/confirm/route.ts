import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";

/**
 * Link mágico do e-mail: valida e abre a sessão. Aceita os dois formatos do Supabase:
 *  - ?token_hash=...&type=email  → modelo de e-mail personalizado (supabase/templates/magic_link.html)
 *  - ?code=...                   → modelo PADRÃO do Supabase (fluxo PKCE; precisa abrir no mesmo
 *                                   navegador em que o e-mail foi pedido, onde fica o cookie de verificação)
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const tokenHash = searchParams.get("token_hash");
  const type = (searchParams.get("type") ?? "email") as EmailOtpType;
  const nextParam = searchParams.get("next") ?? "/minha-conta";
  const next = nextParam.startsWith("/") && !nextParam.startsWith("//") ? nextParam : "/minha-conta";

  const code = searchParams.get("code");
  if (tokenHash || code) {
    const supabase = await createClient();
    const { data, error } = tokenHash
      ? await supabase.auth.verifyOtp({ type, token_hash: tokenHash })
      : await supabase.auth.exchangeCodeForSession(code!);
    if (!error && data.user) {
      const { data: profile } = await supabase.from("profiles").select("profile_completed_at").eq("id", data.user.id).maybeSingle();
      const dest = profile?.profile_completed_at ? next : `/completar-cadastro?next=${encodeURIComponent(next)}`;
      return NextResponse.redirect(new URL(dest, origin));
    }
  }
  return NextResponse.redirect(new URL("/entrar?erro=link", origin));
}
