/** Tipos das linhas usadas no app (subconjunto do esquema em supabase/migrations). */
export type Role = "client" | "admin" | "professional";

export interface Profile {
  id: string;
  role: Role;
  full_name: string | null;
  email: string;
  whatsapp: string | null;
  birth_date: string | null;
  marketing_opt_in: boolean;
  tags: string[];
  admin_notes: string | null;
  no_show_count: number;
  late_cancel_count: number;
  referral_code: string | null;
  profile_completed_at: string | null;
  deleted_at: string | null;
  cpf?: string | null;
  gateway_customer_id?: string | null;
  created_at: string;
}

export interface Settings {
  studio_name: string;
  tagline: string | null;
  instagram: string | null;
  whatsapp: string | null;
  contact_email: string | null;
  logo_path: string | null;
  palette: { primary: string; accent: string; background: string; surface: string; text: string };
  pix_key: string | null;
  pix_holder_name: string | null;
  site_url: string;
  slot_step_min: number;
  default_buffer_min: number;
  min_advance_hours: number;
  max_advance_days_regular: number;
  max_advance_days_subscriber: number;
  late_tolerance_min: number;
  cancel_window_hours: number;
  maintenance_max_days: number;
  auto_confirm_subscribers: boolean;
  deposit_enabled: boolean;
  deposit_percent: number;
  maintenance_reminder_days: number;
  reactivation_after_days: number;
  aftercare_text: string;
  cancellation_policy_text: string;
  privacy_policy_text: string;
  privacy_policy_version: number;
  anamnesis_term_text: string;
  anamnesis_term_version: number;
  club_terms_text: string;
}

export interface Location {
  id: string;
  name: string;
  neighborhood: string;
  city: string;
  state: string;
  address: string | null;
  maps_url: string | null;
  active: boolean;
  sort_order: number;
}

export interface Service {
  id: string;
  category_id: string | null;
  kind: "application" | "maintenance" | "removal" | "other";
  name: string;
  description: string | null;
  photo_path: string | null;
  price_cents: number;
  duration_min: number;
  buffer_after_min: number | null;
  material_cost_cents: number;
  plan_eligible: boolean;
  active: boolean;
  sort_order: number;
  service_categories?: { name: string } | null;
  service_locations?: { location_id: string }[];
  service_price_tiers?: { max_days: number; price_cents: number }[];
}

export interface Plan {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  icon: string | null;
  highlight: boolean;
  price_cents: number;
  compare_price_cents: number | null;
  sessions_per_cycle: number;
  extras_per_cycle: number;
  min_commitment_months: number;
  min_days_between_sessions: number;
  outside_discount_pct: number;
  setup_fee_cents: number;
  setup_included_after_months: number | null;
  rollover_cycles: number;
  max_subscribers: number | null;
  priority_advance_days: number | null;
  active: boolean;
  sort_order: number;
  plan_services?: { credit_type: string; services: { name: string } | null }[];
}

export interface Appointment {
  id: string;
  client_id: string;
  location_id: string;
  service_id: string;
  starts_at: string;
  ends_at: string;
  blocked_until: string;
  status: "pending" | "confirmed" | "done" | "cancelled" | "no_show";
  source: "online" | "manual";
  price_cents: number;
  discount_cents: number;
  deposit_cents: number;
  deposit_status: string;
  subscription_id: string | null;
  paid_cents: number | null;
  payment_method: string | null;
  presence_confirmed_at: string | null;
  cancel_reason: string | null;
  late_cancel: boolean;
  client_notes: string | null;
  admin_notes: string | null;
  created_at: string;
  services?: { name: string; duration_min: number; kind: string } | null;
  locations?: { name: string; neighborhood: string; city: string; address: string | null; maps_url: string | null } | null;
  profiles?: { id: string; full_name: string | null; whatsapp: string | null; tags: string[]; no_show_count: number } | null;
}
