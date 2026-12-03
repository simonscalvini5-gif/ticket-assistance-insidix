import { format, startOfMonth, startOfWeek, addMonths, addWeeks } from "date-fns";
import { fr } from "date-fns/locale";
import { OPEN_STATUSES, STATUS_META, type TicketStatus } from "@/lib/tickets/status";
import type { KpiKey, PeriodKey } from "./definitions";

/** Calculs du dashboard : fonctions pures, sans accès réseau (testées unitairement). */

export type DashTicket = {
  id: string;
  number: string;
  title: string;
  status: TicketStatus;
  created_at: string;
  taken_at: string | null;
  resolved_at: string | null;
  due_at: string | null;
  downtime_minutes: number | null;
  parts_scrapped: number | null;
  parts_impacted: number | null;
  production_stopped: boolean;
  request_type: { id: string; label: string; color: string; is_suggestion: boolean } | null;
  criticality: { id: string; label: string; color: string; position: number } | null;
  workshop: { id: string; name: string } | null;
  workstation: { id: string; name: string } | null;
  machine: { id: string; name: string } | null;
};

export type Range = { from: Date; to: Date };

export function resolveRange(period: PeriodKey, custom: { from?: string | null; to?: string | null }, now = new Date()): Range {
  const to = new Date(now);
  const days: Record<string, number> = { "7j": 7, "30j": 30, "90j": 90, "12m": 365 };
  if (period === "annee") return { from: new Date(now.getFullYear(), 0, 1), to };
  if (period === "perso" && custom.from) {
    const from = new Date(`${custom.from}T00:00:00`);
    const end = custom.to ? new Date(`${custom.to}T23:59:59`) : to;
    if (!Number.isNaN(from.getTime()) && !Number.isNaN(end.getTime()) && from < end) return { from, to: end };
  }
  const d = days[period] ?? 90;
  return { from: new Date(now.getTime() - d * 24 * 3600_000), to };
}

export function previousRange(r: Range): Range {
  const len = r.to.getTime() - r.from.getTime();
  return { from: new Date(r.from.getTime() - len), to: new Date(r.from.getTime()) };
}

const inRange = (v: string | null, r: Range) => !!v && new Date(v) >= r.from && new Date(v) <= r.to;
const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
const minutes = (a: string, b: string) => (new Date(b).getTime() - new Date(a).getTime()) / 60_000;

export type KpiValues = Record<KpiKey, number | null>;

/**
 * @param tickets tickets concernés (créés ou résolus dans la fenêtre de calcul)
 * @param open    tickets actuellement ouverts (toutes dates)
 */
export function computeKpis(tickets: DashTicket[], open: DashTicket[], r: Range, topCriticalityId: string | null): KpiValues {
  const created = tickets.filter((t) => inRange(t.created_at, r));
  const resolved = tickets.filter((t) => inRange(t.resolved_at, r));
  const resolvedWithDue = resolved.filter((t) => t.due_at && t.status !== "rejete");
  const onTime = resolvedWithDue.filter((t) => new Date(t.resolved_at!).getTime() <= new Date(t.due_at!).getTime());
  return {
    open: open.length,
    critical_open: topCriticalityId ? open.filter((t) => t.criticality?.id === topCriticalityId).length : null,
    avg_take: avg(created.filter((t) => t.taken_at).map((t) => minutes(t.created_at, t.taken_at!))),
    avg_resolution: avg(resolved.map((t) => minutes(t.created_at, t.resolved_at!))),
    on_time_rate: resolvedWithDue.length ? (onTime.length / resolvedWithDue.length) * 100 : null,
    downtime: created.reduce((s, t) => s + (t.downtime_minutes ?? 0), 0),
    created: created.length,
    resolved: resolved.length,
    scrapped: created.reduce((s, t) => s + (t.parts_scrapped ?? 0), 0),
    suggestions: created.filter((t) => t.request_type?.is_suggestion).length,
  };
}

export type Bucket = { key: string; label: string; start: Date; end: Date };

export function buckets(r: Range): { granularity: "semaine" | "mois"; items: Bucket[] } {
  const days = (r.to.getTime() - r.from.getTime()) / (24 * 3600_000);
  const granularity = days <= 120 ? "semaine" : "mois";
  const items: Bucket[] = [];
  let cur = granularity === "semaine" ? startOfWeek(r.from, { weekStartsOn: 1 }) : startOfMonth(r.from);
  while (cur <= r.to && items.length < 60) {
    const next = granularity === "semaine" ? addWeeks(cur, 1) : addMonths(cur, 1);
    items.push({
      key: cur.toISOString(),
      label: granularity === "semaine" ? format(cur, "d MMM", { locale: fr }) : format(cur, "MMM yy", { locale: fr }),
      start: cur,
      end: next,
    });
    cur = next;
  }
  return { granularity, items };
}

function bucketIndex(items: Bucket[], value: string | null) {
  if (!value) return -1;
  const t = new Date(value).getTime();
  return items.findIndex((b) => t >= b.start.getTime() && t < b.end.getTime());
}

export function timelineSeries(tickets: DashTicket[], r: Range) {
  const { granularity, items } = buckets(r);
  const rows = items.map((b) => ({ label: b.label, crees: 0, resolus: 0, critiques: 0 }));
  const topPos = Math.min(...tickets.map((t) => t.criticality?.position ?? 99));
  for (const t of tickets) {
    if (inRange(t.created_at, r)) {
      const i = bucketIndex(items, t.created_at);
      if (i >= 0) {
        rows[i].crees++;
        if (t.criticality?.position === topPos) rows[i].critiques++;
      }
    }
    if (inRange(t.resolved_at, r)) {
      const i = bucketIndex(items, t.resolved_at);
      if (i >= 0) rows[i].resolus++;
    }
  }
  return { granularity, rows };
}

export function suggestionsSeries(tickets: DashTicket[], r: Range) {
  const { items } = buckets(r);
  const rows = items.map((b) => ({ label: b.label, proposees: 0, realisees: 0 }));
  for (const t of tickets) {
    if (!t.request_type?.is_suggestion) continue;
    if (inRange(t.created_at, r)) {
      const i = bucketIndex(items, t.created_at);
      if (i >= 0) rows[i].proposees++;
    }
    if (inRange(t.resolved_at, r) && (t.status === "resolu" || t.status === "cloture")) {
      const i = bucketIndex(items, t.resolved_at);
      if (i >= 0) rows[i].realisees++;
    }
  }
  return rows;
}

export type Slice = { name: string; value: number; color: string };

export function groupCount(tickets: DashTicket[], key: (t: DashTicket) => { name: string; color?: string } | null, limit?: number): Slice[] {
  const map = new Map<string, Slice>();
  for (const t of tickets) {
    const k = key(t);
    if (!k) continue;
    const cur = map.get(k.name) ?? { name: k.name, value: 0, color: k.color ?? "#6b7380" };
    cur.value++;
    map.set(k.name, cur);
  }
  const sorted = [...map.values()].sort((a, b) => b.value - a.value);
  return limit ? sorted.slice(0, limit) : sorted;
}

export function byType(tickets: DashTicket[]) {
  return groupCount(tickets, (t) => (t.request_type ? { name: t.request_type.label, color: t.request_type.color } : null));
}

export function byCriticality(tickets: DashTicket[]) {
  const slices = groupCount(tickets, (t) => (t.criticality ? { name: t.criticality.label, color: t.criticality.color } : null));
  const pos = new Map(tickets.filter((t) => t.criticality).map((t) => [t.criticality!.label, t.criticality!.position]));
  return slices.sort((a, b) => (pos.get(a.name) ?? 0) - (pos.get(b.name) ?? 0));
}

export function byStatus(tickets: DashTicket[]) {
  return groupCount(tickets, (t) => ({ name: STATUS_META[t.status].label, color: STATUS_META[t.status].color }));
}

export function byLocation(tickets: DashTicket[], level: "workstation" | "machine", limit = 10) {
  return groupCount(tickets, (t) => (t[level] ? { name: t[level]!.name, color: "#2c55ad" } : null), limit);
}

export function downtimeByMachine(tickets: DashTicket[], limit = 10): Slice[] {
  const map = new Map<string, number>();
  for (const t of tickets) {
    const name = t.machine?.name ?? t.workstation?.name;
    if (!name || !t.downtime_minutes) continue;
    map.set(name, (map.get(name) ?? 0) + t.downtime_minutes);
  }
  return [...map.entries()]
    .map(([name, value]) => ({ name, value, color: "#c08410" }))
    .sort((a, b) => b.value - a.value)
    .slice(0, limit);
}

export type Recurring = { label: string; place: string; type: string; color: string; count: number; downtime: number; last: string; numbers: string[] };

/** Problèmes récurrents : même machine (ou poste) et même type, au moins 2 fois. */
export function topRecurring(tickets: DashTicket[], limit = 5): Recurring[] {
  const map = new Map<string, Recurring>();
  for (const t of tickets) {
    if (t.request_type?.is_suggestion) continue;
    const place = t.machine?.name ?? t.workstation?.name;
    if (!place || !t.request_type) continue;
    const key = `${place}|${t.request_type.id}`;
    const cur = map.get(key) ?? { label: `${place} — ${t.request_type.label}`, place, type: t.request_type.label, color: t.request_type.color, count: 0, downtime: 0, last: t.created_at, numbers: [] };
    cur.count++;
    cur.downtime += t.downtime_minutes ?? 0;
    if (t.created_at > cur.last) cur.last = t.created_at;
    cur.numbers.push(t.number);
    map.set(key, cur);
  }
  return [...map.values()]
    .filter((r) => r.count >= 2)
    .sort((a, b) => b.count - a.count || b.downtime - a.downtime)
    .slice(0, limit);
}

export function isOpenTicket(t: Pick<DashTicket, "status">) {
  return OPEN_STATUSES.includes(t.status);
}
