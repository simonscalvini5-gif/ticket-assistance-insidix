import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { OPEN_STATUSES } from "@/lib/tickets/status";
import { isUuid } from "@/lib/utils";
import {
  byCriticality,
  byLocation,
  byStatus,
  byType,
  computeKpis,
  downtimeByMachine,
  previousRange,
  resolveRange,
  suggestionsSeries,
  timelineSeries,
  topRecurring,
  type DashTicket,
} from "./compute";
import { PERIODS, type PeriodKey } from "./definitions";

const DASH_SELECT =
  "id, number, title, status, created_at, taken_at, resolved_at, due_at, downtime_minutes, parts_scrapped, parts_impacted, production_stopped, request_type:request_types(id, label, color, is_suggestion), criticality:criticality_levels(id, label, color, position), workshop:workshops(id, name), workstation:workstations(id, name), machine:machines(id, name)";

type Params = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? null;

export type DashboardFilters = { period: PeriodKey; from: string | null; to: string | null; workshop: string | null; type: string | null; criticality: string | null };

export function parseDashboardFilters(params: Params): DashboardFilters {
  const p = one(params.periode);
  const date = (v: string | null) => (v && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null);
  return {
    period: (PERIODS.some((x) => x.key === p) ? p : "90j") as PeriodKey,
    from: date(one(params.du)),
    to: date(one(params.au)),
    workshop: isUuid(one(params.atelier)) ? one(params.atelier) : null,
    type: isUuid(one(params.type)) ? one(params.type) : null,
    criticality: isUuid(one(params.crit)) ? one(params.crit) : null,
  };
}

export async function loadDashboard(supabase: SupabaseClient<Database>, f: DashboardFilters) {
  const range = resolveRange(f.period, { from: f.from, to: f.to });
  const prev = previousRange(range);

  const scope = <Q extends { eq: (c: string, v: string) => Q }>(q: Q) => {
    let r = q;
    if (f.workshop) r = r.eq("workshop_id", f.workshop);
    if (f.type) r = r.eq("request_type_id", f.type);
    if (f.criticality) r = r.eq("criticality_id", f.criticality);
    return r;
  };

  const since = prev.from.toISOString();
  const [win, open, crits] = await Promise.all([
    scope(
      supabase
        .from("tickets")
        .select(DASH_SELECT)
        .or(`created_at.gte.${since},resolved_at.gte.${since}`)
        .lte("created_at", range.to.toISOString())
        .limit(20000),
    ),
    scope(supabase.from("tickets").select(DASH_SELECT).in("status", OPEN_STATUSES).eq("archived", false).limit(20000)),
    supabase.from("criticality_levels").select("id").order("position").limit(1),
  ]);

  const all = (win.data ?? []) as DashTicket[];
  const openTickets = (open.data ?? []) as DashTicket[];
  const topCrit = crits.data?.[0]?.id ?? null;
  const inCurrent = all.filter((t) => new Date(t.created_at) >= range.from && new Date(t.created_at) <= range.to);

  return {
    range,
    prev,
    tickets: inCurrent,
    kpis: computeKpis(all, openTickets, range, topCrit),
    prevKpis: computeKpis(all, openTickets, prev, topCrit),
    timeline: timelineSeries(all, range),
    suggestions: suggestionsSeries(all, range),
    byType: byType(inCurrent),
    byCriticality: byCriticality(inCurrent),
    byStatus: byStatus(inCurrent),
    byWorkstation: byLocation(inCurrent, "workstation"),
    byMachine: byLocation(inCurrent, "machine"),
    downtime: downtimeByMachine(inCurrent),
    recurring: topRecurring(inCurrent),
  };
}
