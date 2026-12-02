import { OPEN_STATUSES, STATUS_ORDER, type TicketStatus } from "./status";
import { isUuid } from "@/lib/utils";

/** Filtres de la liste Bureau Méthode (lus depuis l'URL, partagés avec l'export Excel). */
export type TicketFilters = {
  q: string;
  statuses: TicketStatus[];
  criticalities: string[];
  types: string[];
  workshop: string | null;
  workstation: string | null;
  machine: string | null;
  assignee: "moi" | "aucun" | string | null;
  from: string | null;
  to: string | null;
  archived: boolean;
  late: boolean;
  sort: "recent" | "ancien" | "criticite" | "echeance";
  page: number;
};

export const PAGE_SIZE = 40;

type Params = Record<string, string | string[] | undefined>;

function first(v: string | string[] | undefined) {
  return Array.isArray(v) ? v[0] : v;
}

function list(v: string | string[] | undefined) {
  return (first(v) ?? "").split(",").map((s) => s.trim()).filter(Boolean);
}

function date(v: string | string[] | undefined) {
  const s = first(v);
  return s && /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : null;
}

export function parseFilters(params: Params): TicketFilters {
  const statusParam = first(params.statut);
  let statuses: TicketStatus[];
  if (!statusParam || statusParam === "ouverts") statuses = [...OPEN_STATUSES];
  else if (statusParam === "tous") statuses = [];
  else statuses = list(params.statut).filter((s): s is TicketStatus => (STATUS_ORDER as string[]).includes(s));

  const assignee = first(params.assigne) ?? null;
  const sort = first(params.tri);
  return {
    q: (first(params.q) ?? "").slice(0, 100),
    statuses,
    criticalities: list(params.crit).filter(isUuid),
    types: list(params.type).filter(isUuid),
    workshop: isUuid(first(params.atelier)) ? first(params.atelier)! : null,
    workstation: isUuid(first(params.poste)) ? first(params.poste)! : null,
    machine: isUuid(first(params.machine)) ? first(params.machine)! : null,
    assignee: assignee === "moi" || assignee === "aucun" || isUuid(assignee) ? assignee : null,
    from: date(params.du),
    to: date(params.au),
    archived: first(params.archives) === "1",
    late: first(params.retard) === "1",
    sort: sort === "ancien" || sort === "criticite" || sort === "echeance" ? sort : "recent",
    page: Math.max(1, Number(first(params.page)) || 1),
  };
}

/** Échappe la recherche pour la syntaxe « or » de PostgREST. */
export function sanitizeSearch(q: string) {
  return q.replace(/[,()%*\\:"']/g, " ").trim();
}

// Typage volontairement souple : s'applique à n'importe quelle requête sur « tickets »
type Filterable = {
  eq(column: string, value: unknown): Filterable;
  in(column: string, values: unknown[]): Filterable;
  is(column: string, value: null): Filterable;
  gte(column: string, value: unknown): Filterable;
  lt(column: string, value: unknown): Filterable;
  or(filters: string): Filterable;
};

/** Applique les filtres à une requête Supabase sur la table tickets. */
export function applyFilters<Q>(query: Q, f: TicketFilters, currentUserId: string): Q {
  let q = query as unknown as Filterable;
  if (f.statuses.length) q = q.in("status", f.statuses);
  if (f.criticalities.length) q = q.in("criticality_id", f.criticalities);
  if (f.types.length) q = q.in("request_type_id", f.types);
  if (f.workshop) q = q.eq("workshop_id", f.workshop);
  if (f.workstation) q = q.eq("workstation_id", f.workstation);
  if (f.machine) q = q.eq("machine_id", f.machine);
  if (f.assignee === "moi") q = q.eq("assigned_to", currentUserId);
  else if (f.assignee === "aucun") q = q.is("assigned_to", null);
  else if (f.assignee) q = q.eq("assigned_to", f.assignee);
  if (f.from) q = q.gte("created_at", new Date(`${f.from}T00:00:00`).toISOString());
  if (f.to) {
    const end = new Date(`${f.to}T00:00:00`);
    end.setDate(end.getDate() + 1);
    q = q.lt("created_at", end.toISOString());
  }
  if (!f.archived) q = q.eq("archived", false);
  if (f.late) q = q.in("status", OPEN_STATUSES).lt("due_at", new Date().toISOString());
  const s = sanitizeSearch(f.q);
  if (s) q = q.or(`number.ilike.%${s}%,title.ilike.%${s}%,description.ilike.%${s}%,part_reference.ilike.%${s}%,created_by_name.ilike.%${s}%`);
  return q as unknown as Q;
}

/** Reconstruit la chaîne de requête à partir de paramètres modifiés. */
export function withParams(current: URLSearchParams | Params, patch: Record<string, string | null>) {
  const p = new URLSearchParams();
  if (current instanceof URLSearchParams) current.forEach((v, k) => p.set(k, v));
  else Object.entries(current).forEach(([k, v]) => v != null && p.set(k, Array.isArray(v) ? v[0] : v));
  for (const [k, v] of Object.entries(patch)) {
    if (v == null || v === "") p.delete(k);
    else p.set(k, v);
  }
  if (!("page" in patch)) p.delete("page");
  const s = p.toString();
  return s ? `?${s}` : "";
}
