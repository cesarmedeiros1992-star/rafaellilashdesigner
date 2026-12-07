import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";

/** Link mágico do e-mail: valida o token e abre a sessão. */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const tokenHash = searchParams.get("token_hash");
  const type = (searchParams.get("type") ?? "email") as EmailOtpType;
  const nextParam = searchParams.get("next") ?? "/minha-conta";
  const next = nextParam.startsWith("/") && !nextParam.startsWith("//") ? nextParam : "/minha-conta";

  if (tokenHash) {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
    if (!error && data.user) {
      const { data: profile } = await supabase.from("profiles").select("profile_completed_at").eq("id", data.user.id).maybeSingle();
      const dest = profile?.profile_completed_at ? next : `/completar-cadastro?next=${encodeURIComponent(next)}`;
      return NextResponse.redirect(new URL(dest, origin));
    }
  }
  return NextResponse.redirect(new URL("/entrar?erro=link", origin));
}
