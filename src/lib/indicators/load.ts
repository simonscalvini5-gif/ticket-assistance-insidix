import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { isUuid } from "@/lib/utils";
import { computeDashboard, localDate, type ControlRow, type DocRow, type NcRow, type RequestRow } from "./compute";
import { normalizeIndicatorSettings, type IndicatorSettings } from "./definitions";

type Client = SupabaseClient<Database>;
type Params = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? null;

export function todayParis() {
  return localDate(new Date().toISOString())!;
}

export async function getIndicatorSettings(supabase: Client): Promise<IndicatorSettings> {
  const { data } = await supabase.from("app_settings").select("value").eq("key", "indicators").maybeSingle();
  return normalizeIndicatorSettings(data?.value);
}

export type IndicatorFilters = { year: number; month: number; machineId: string | null; versionId: string | null; delayMode: IndicatorSettings["delay_mode"] };

export function parseIndicatorFilters(params: Params, settings: IndicatorSettings): IndicatorFilters {
  const today = todayParis();
  const year = Number(one(params.annee)) || settings.year || Number(today.slice(0, 4));
  const defaultMonth = year === Number(today.slice(0, 4)) ? Number(today.slice(5, 7)) : 12;
  const month = Math.min(12, Math.max(1, Number(one(params.mois)) || defaultMonth));
  const delais = one(params.delais);
  return {
    year,
    month,
    machineId: isUuid(one(params.machine)) ? one(params.machine) : null,
    versionId: isUuid(one(params.version)) ? one(params.version) : null,
    delayMode: delais === "ouvres" ? "ouvres" : delais === "calendaires" ? "calendaires" : settings.delay_mode,
  };
}

/** Charge les registres et calcule le tableau de bord (avec la session de l'utilisateur : RLS). */
export async function loadIndicators(supabase: Client, filters: IndicatorFilters, settings: IndicatorSettings) {
  const [docs, controls, requests, ncs, tickets, machines, refs] = await Promise.all([
    supabase.from("method_documents").select("id, machine_id, version_id, planned_date, available_date").limit(20000),
    supabase.from("quality_controls").select("machine_id, version_id, controlled, anomalies_total, anomalies").limit(20000),
    supabase.from("method_requests").select("requested_on, closed_on").limit(20000),
    supabase.from("nonconformities").select("machine_id, version_id, cause_id, created_on, closed_on").limit(20000),
    supabase.from("tickets").select("created_at, resolved_at, closed_at, status, request_type:request_types(is_suggestion)").limit(50000),
    supabase.from("machines").select("id, name, hidden, position").order("position"),
    supabase.from("ref_items").select("id, list, label, hidden, position").order("position"),
  ]);

  const ticketRequests: RequestRow[] = (tickets.data ?? [])
    .filter((t) => settings.include_suggestions || !t.request_type?.is_suggestion)
    .map((t) => ({ requested_on: localDate(t.created_at)!, closed_on: localDate(t.resolved_at ?? t.closed_at) }));
  const allRequests: RequestRow[] = [...(requests.data ?? []), ...ticketRequests];

  const refsOf = (list: string) => (refs.data ?? []).filter((r) => r.list === list && !r.hidden).map((r) => ({ id: r.id, label: r.label }));
  // Machines : visibles, ou présentes dans les registres
  const used = new Set([...(docs.data ?? []), ...(controls.data ?? []), ...(ncs.data ?? [])].map((r) => r.machine_id));
  const machineList = (machines.data ?? []).filter((m) => !m.hidden || used.has(m.id)).map((m) => ({ id: m.id, label: m.name }));
  const versions = refsOf("version");
  const anomalyCauses = refsOf("anomaly_cause");
  const ncCauses = refsOf("nc_cause");

  const dashboard = computeDashboard({
    docs: (docs.data ?? []) as DocRow[],
    controls: (controls.data ?? []).map((c) => ({ ...c, anomalies: (c.anomalies ?? {}) as Record<string, number> })) as ControlRow[],
    requests: allRequests,
    ncs: (ncs.data ?? []) as NcRow[],
    settings: { ...settings, delay_mode: filters.delayMode },
    filters: { machineId: filters.machineId, versionId: filters.versionId, year: filters.year, month: filters.month },
    today: todayParis(),
    machines: machineList,
    versions,
    anomalyCauses,
    ncCauses,
  });

  return {
    dashboard,
    machines: machineList,
    versions,
    anomalyCauses,
    ncCauses,
    counts: {
      documents: docs.data?.length ?? 0,
      controls: controls.data?.length ?? 0,
      requests: allRequests.length,
      manualRequests: requests.data?.length ?? 0,
      ticketRequests: ticketRequests.length,
      ncs: ncs.data?.length ?? 0,
    },
  };
}
