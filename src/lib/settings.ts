import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export type Appearance = {
  site_name: string;
  welcome_message: string;
  primary_color: string;
  logo_url: string | null;
};

export type DashboardSettings = {
  kpis: string[];
  charts: string[];
  objectives: { on_time_rate: number; avg_take_minutes: number; avg_resolution_hours: number };
};

export type GeneralSettings = {
  ticket_prefix: string;
  info_request_expiry_days: number;
  info_request_max_uses: number;
  archive_after_days: number;
};

export const DEFAULT_APPEARANCE: Appearance = {
  site_name: "TDM Assistance",
  welcome_message:
    "Bienvenue sur l'espace tickets de l'atelier TDM. Signalez un problème ou proposez une amélioration en moins de 2 minutes.",
  primary_color: "#1f3f84",
  logo_url: null,
};

export const DEFAULT_DASHBOARD: DashboardSettings = {
  kpis: ["open", "critical_open", "avg_take", "avg_resolution", "on_time_rate", "downtime"],
  charts: ["timeline", "by_type", "by_criticality", "by_location", "top_recurring", "suggestions"],
  objectives: { on_time_rate: 90, avg_take_minutes: 60, avg_resolution_hours: 48 },
};

export const DEFAULT_GENERAL: GeneralSettings = {
  ticket_prefix: "TDM",
  info_request_expiry_days: 7,
  info_request_max_uses: 3,
  archive_after_days: 365,
};

function safeColor(c: unknown) {
  return typeof c === "string" && /^#[0-9a-f]{6}$/i.test(c) ? c : DEFAULT_APPEARANCE.primary_color;
}

/** Apparence (lisible sans être connecté : page de connexion). */
export const getAppearance = cache(async (): Promise<Appearance> => {
  try {
    const supabase = await createClient();
    const { data } = await supabase.from("app_settings").select("value").eq("key", "appearance").maybeSingle();
    const v = (data?.value ?? {}) as Partial<Appearance>;
    return {
      site_name: v.site_name?.trim() || DEFAULT_APPEARANCE.site_name,
      welcome_message: v.welcome_message ?? DEFAULT_APPEARANCE.welcome_message,
      primary_color: safeColor(v.primary_color),
      logo_url: v.logo_url || null,
    };
  } catch {
    return DEFAULT_APPEARANCE;
  }
});

export const getDashboardSettings = cache(async (): Promise<DashboardSettings> => {
  const supabase = await createClient();
  const { data } = await supabase.from("app_settings").select("value").eq("key", "dashboard").maybeSingle();
  const v = (data?.value ?? {}) as Partial<DashboardSettings>;
  return {
    kpis: Array.isArray(v.kpis) ? v.kpis : DEFAULT_DASHBOARD.kpis,
    charts: Array.isArray(v.charts) ? v.charts : DEFAULT_DASHBOARD.charts,
    objectives: { ...DEFAULT_DASHBOARD.objectives, ...(v.objectives ?? {}) },
  };
});

/** Réglages généraux, lus avec la clé de service (utilisés aussi par la page de réponse externe). */
export const getGeneralSettings = cache(async (): Promise<GeneralSettings> => {
  const admin = createAdminClient();
  const { data } = await admin.from("app_settings").select("value").eq("key", "general").maybeSingle();
  return { ...DEFAULT_GENERAL, ...((data?.value ?? {}) as Partial<GeneralSettings>) };
});
