"use client";
import { createBrowserClient } from "@supabase/ssr";

/** Cliente Supabase no navegador (sessão em cookies, compartilhada com o servidor). */
export function createClient() {
  return createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);
}
