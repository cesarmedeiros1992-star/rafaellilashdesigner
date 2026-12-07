import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Profile } from "@/lib/types";

/**
 * Camada de acesso (DAL): lê a sessão uma vez por requisição.
 * A autorização definitiva é sempre do banco (RLS + checagens nas funções).
 */
export const getSessionProfile = cache(async (): Promise<Profile | null> => {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  const { data } = await supabase.from("profiles").select("*").eq("id", user.id).maybeSingle();
  return (data as Profile) ?? null;
});

export async function requireProfile(next = "/minha-conta"): Promise<Profile> {
  const p = await getSessionProfile();
  if (!p) redirect(`/entrar?next=${encodeURIComponent(next)}`);
  if (!p.profile_completed_at) redirect(`/completar-cadastro?next=${encodeURIComponent(next)}`);
  return p;
}

export async function requireAdmin(): Promise<Profile> {
  const p = await getSessionProfile();
  if (!p) redirect("/entrar?next=/admin");
  if (p.role !== "admin") redirect("/minha-conta");
  return p;
}
