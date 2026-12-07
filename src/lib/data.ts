import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import type { Location, Plan, Service, Settings } from "@/lib/types";
import { env } from "@/lib/env";

/** Consultas públicas compartilhadas (memorizadas por requisição). */
export const getSettings = cache(async (): Promise<Settings> => {
  const supabase = await createClient();
  const { data } = await supabase.from("studio_settings").select("*").eq("id", 1).maybeSingle();
  return (data as Settings) ?? DEFAULT_SETTINGS;
});

export const getLocations = cache(async (): Promise<Location[]> => {
  const supabase = await createClient();
  const { data } = await supabase.from("locations").select("*").eq("active", true).order("sort_order");
  return (data as Location[]) ?? [];
});

export const getServices = cache(async (): Promise<Service[]> => {
  const supabase = await createClient();
  const { data } = await supabase
    .from("services")
    .select("*, service_categories(name), service_locations(location_id), service_price_tiers(max_days, price_cents)")
    .eq("active", true)
    .order("sort_order");
  return (data as Service[]) ?? [];
});

export const getPlans = cache(async (): Promise<Plan[]> => {
  const supabase = await createClient();
  const { data } = await supabase
    .from("plans")
    .select("*, plan_services(credit_type, services(name))")
    .eq("active", true)
    .order("sort_order");
  return (data as Plan[]) ?? [];
});

export function publicAssetUrl(path: string | null | undefined): string | null {
  if (!path) return null;
  if (/^https?:\/\//.test(path) || path.startsWith("/")) return path;
  return `${env.supabaseUrl}/storage/v1/object/public/public-assets/${path}`;
}

const DEFAULT_SETTINGS: Settings = {
  studio_name: "Rafaelli Ribeiro Lash Designer",
  tagline: "Extensão de cílios com delicadeza e técnica",
  instagram: "lashrafaelliribeiro",
  whatsapp: "+5541991467139",
  contact_email: null,
  logo_path: null,
  palette: { primary: "#B76E79", accent: "#C9A15B", background: "#FBF7F4", surface: "#F3E7E1", text: "#2B2024" },
  pix_key: null,
  pix_holder_name: null,
  site_url: env.siteUrl,
  slot_step_min: 15,
  default_buffer_min: 15,
  min_advance_hours: 2,
  max_advance_days_regular: 15,
  max_advance_days_subscriber: 30,
  late_tolerance_min: 15,
  cancel_window_hours: 24,
  maintenance_max_days: 21,
  auto_confirm_subscribers: true,
  deposit_enabled: true,
  deposit_percent: 30,
  maintenance_reminder_days: 15,
  reactivation_after_days: 60,
  aftercare_text: "",
  cancellation_policy_text: "",
  privacy_policy_text: "",
  privacy_policy_version: 1,
  anamnesis_term_text: "",
  anamnesis_term_version: 1,
  club_terms_text: "",
};
