/**
 * Calcul des Indicateurs Méthodes — transposition fidèle de l'onglet « Calculs » du classeur.
 * Fonctions pures (aucun accès réseau), testées unitairement.
 *   DÉLAI & QUALITÉ : toutes dates, filtres machine / version.
 *   RÉACTIVITÉ : mensuel (demandes = tickets + demandes saisies), sans filtre machine.
 *   NON-CONFORMITÉS : mensuel, filtres machine / version.
 * Les dates sont des chaînes « AAAA-MM-JJ ».
 */
import {
  INDICATOR_KEYS,
  INDICATORS,
  MONTHS_SHORT,
  type IndicatorKey,
  type IndicatorSetting,
  type IndicatorSettings,
  type Status,
} from "./definitions";

export type DocRow = { id?: string; machine_id: string; version_id: string | null; planned_date: string; available_date: string | null };
export type ControlRow = { machine_id: string; version_id: string | null; controlled: number; anomalies_total: number; anomalies: Record<string, number> };
export type RequestRow = { requested_on: string; closed_on: string | null };
export type NcRow = { machine_id: string; version_id: string | null; cause_id: string | null; created_on: string; closed_on: string | null };
export type Named = { id: string; label: string };

export type Filters = { machineId: string | null; versionId: string | null; year: number; month: number /* 1-12 */ };

// ---------------------------------------------------------------------------
// Dates
// ---------------------------------------------------------------------------
const DAY = 86_400_000;
const toUtc = (d: string) => Date.UTC(Number(d.slice(0, 4)), Number(d.slice(5, 7)) - 1, Number(d.slice(8, 10)));
export const pad = (n: number) => String(n).padStart(2, "0");
export const ymd = (y: number, m: number, d: number) => `${y}-${pad(m)}-${pad(d)}`;
export const endOfMonth = (y: number, m: number) => ymd(y, m, new Date(Date.UTC(y, m, 0)).getUTCDate());

/** Date locale (Europe/Paris) d'un horodatage ISO, au format AAAA-MM-JJ. */
export function localDate(iso: string | null | undefined): string | null {
  if (!iso) return null;
  return new Intl.DateTimeFormat("fr-CA", { timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(iso));
}

/** NETWORKDAYS d'Excel (lundi → vendredi, bornes incluses). */
export function networkDays(a: string, b: string) {
  let start = toUtc(a);
  let end = toUtc(b);
  const sign = end >= start ? 1 : -1;
  if (sign < 0) [start, end] = [end, start];
  let n = 0;
  for (let t = start; t <= end; t += DAY) {
    const wd = new Date(t).getUTCDay();
    if (wd !== 0 && wd !== 6) n++;
  }
  return n * sign;
}

/** Délai de traitement : calendaires = clôture − ouverture ; ouvrés = MAX(0, NETWORKDAYS − 1). */
export function processingDays(from: string, to: string, mode: IndicatorSettings["delay_mode"]) {
  if (mode === "ouvres") return Math.max(0, networkDays(from, to) - 1);
  return Math.round((toUtc(to) - toUtc(from)) / DAY);
}

// ---------------------------------------------------------------------------
// Statuts (onglet Calculs, colonnes J et O)
// ---------------------------------------------------------------------------
export function evaluate(value: number | null, s: IndicatorSetting): Status {
  if (value == null) return "sans_donnees";
  if (s.sense === "hausse") return value >= s.objective ? "cible" : value >= s.alert ? "vigilance" : "hors_cible";
  return value <= s.objective ? "cible" : value <= s.alert ? "vigilance" : "hors_cible";
}

/** Atteinte de l'objectif (0 → 1) pour la jauge. */
export function attainment(value: number | null, s: IndicatorSetting) {
  if (value == null) return 0;
  if (s.sense === "hausse") return s.objective === 0 ? 1 : Math.min(1, Math.max(0, value / s.objective));
  return value <= s.objective ? 1 : s.objective / value;
}

// ---------------------------------------------------------------------------
// DÉLAI
// ---------------------------------------------------------------------------
export type DocStatus = "a_lheure" | "en_retard" | "a_venir";

export function docStatus(d: Pick<DocRow, "planned_date" | "available_date">, today: string): { status: DocStatus; lateDays: number | null } {
  if (d.available_date) {
    const late = toUtc(d.available_date) > toUtc(d.planned_date);
    return { status: late ? "en_retard" : "a_lheure", lateDays: late ? Math.round((toUtc(d.available_date) - toUtc(d.planned_date)) / DAY) : 0 };
  }
  if (toUtc(d.planned_date) < toUtc(today)) return { status: "en_retard", lateDays: Math.round((toUtc(today) - toUtc(d.planned_date)) / DAY) };
  return { status: "a_venir", lateDays: null };
}

const matches = (row: { machine_id: string; version_id: string | null }, machineId: string | null, versionId: string | null) =>
  (!machineId || row.machine_id === machineId) && (!versionId || row.version_id === versionId);

export function delaiStats(docs: DocRow[], today: string, machineId: string | null, versionId: string | null) {
  let onTime = 0;
  let late = 0;
  let upcoming = 0;
  for (const d of docs) {
    if (!matches(d, machineId, versionId)) continue;
    const s = docStatus(d, today).status;
    if (s === "a_lheure") onTime++;
    else if (s === "en_retard") late++;
    else upcoming++;
  }
  const due = onTime + late;
  return { onTime, late, upcoming, due, rate: due ? (onTime / due) * 100 : null };
}

// ---------------------------------------------------------------------------
// QUALITÉ
// ---------------------------------------------------------------------------
export function qualiteStats(controls: ControlRow[], machineId: string | null, versionId: string | null) {
  let controlled = 0;
  let withAnomaly = 0;
  const byCause: Record<string, number> = {};
  for (const c of controls) {
    if (!matches(c, machineId, versionId)) continue;
    controlled += c.controlled;
    withAnomaly += c.anomalies_total;
    for (const [k, n] of Object.entries(c.anomalies ?? {})) byCause[k] = (byCause[k] ?? 0) + (Number(n) || 0);
  }
  return { controlled, withAnomaly, byCause, rate: controlled ? (withAnomaly / controlled) * 100 : null };
}

// ---------------------------------------------------------------------------
// Séries mensuelles (RÉACTIVITÉ & NC) — colonnes E à S de l'onglet Calculs
// ---------------------------------------------------------------------------
export type MonthRow = {
  month: number;
  label: string;
  started: boolean;
  requestsClosed: number | null;
  requestsDelaySum: number | null;
  requestsAvgDelay: number | null;
  requestsPending: number | null;
  ncCreated: number | null;
  ncClosed: number | null;
  ncPending: number | null;
  ncDelaySum: number | null;
  ncAvgDelay: number | null;
  ncRatio: number | null;
};

export function monthRow(
  year: number,
  month: number,
  requests: RequestRow[],
  ncs: NcRow[],
  mode: IndicatorSettings["delay_mode"],
  today: string,
  machineId: string | null,
  versionId: string | null,
): MonthRow {
  // Mois précédent/suivant hors de l'année : on normalise (M-1 de janvier = décembre N-1)
  const y = month < 1 ? year - 1 : month > 12 ? year + 1 : year;
  const m = month < 1 ? 12 : month > 12 ? 1 : month;
  const start = ymd(y, m, 1);
  const end = endOfMonth(y, m);
  const started = start <= today;
  const base: MonthRow = {
    month: m,
    label: MONTHS_SHORT[m - 1],
    started,
    requestsClosed: null,
    requestsDelaySum: null,
    requestsAvgDelay: null,
    requestsPending: null,
    ncCreated: null,
    ncClosed: null,
    ncPending: null,
    ncDelaySum: null,
    ncAvgDelay: null,
    ncRatio: null,
  };
  if (!started) return base;

  let closed = 0;
  let delaySum = 0;
  let pending = 0;
  for (const r of requests) {
    if (r.closed_on && r.closed_on >= start && r.closed_on <= end) {
      closed++;
      delaySum += processingDays(r.requested_on, r.closed_on, mode);
    }
    if (r.requested_on <= end && !(r.closed_on && r.closed_on <= end)) pending++;
  }

  let ncCreated = 0;
  let ncClosed = 0;
  let ncPending = 0;
  let ncDelay = 0;
  for (const n of ncs) {
    if (!matches(n, machineId, versionId)) continue;
    if (n.created_on >= start && n.created_on <= end) ncCreated++;
    if (n.closed_on && n.closed_on >= start && n.closed_on <= end) {
      ncClosed++;
      ncDelay += processingDays(n.created_on, n.closed_on, mode);
    }
    if (n.created_on <= end && !(n.closed_on && n.closed_on <= end)) ncPending++;
  }

  return {
    ...base,
    requestsClosed: closed,
    requestsDelaySum: delaySum,
    requestsAvgDelay: closed ? delaySum / closed : null,
    requestsPending: pending,
    ncCreated,
    ncClosed,
    ncPending,
    ncDelaySum: ncDelay,
    ncAvgDelay: ncClosed ? ncDelay / ncClosed : null,
    ncRatio: ncCreated ? (ncClosed / ncCreated) * 100 : null,
  };
}

const MONTHLY_VALUE: Partial<Record<IndicatorKey, (r: MonthRow) => number | null>> = {
  reactivite_delai: (r) => r.requestsAvgDelay,
  reactivite_attente: (r) => r.requestsPending,
  nc_delai: (r) => r.ncAvgDelay,
  nc_volume: (r) => r.ncPending,
  nc_ratio: (r) => r.ncRatio,
};

export function monthlyValue(key: IndicatorKey, r: MonthRow) {
  return MONTHLY_VALUE[key]?.(r) ?? null;
}

// ---------------------------------------------------------------------------
// Tableau de bord complet
// ---------------------------------------------------------------------------
export type Card = {
  key: IndicatorKey;
  value: number | null;
  previous: number | null;
  delta: number | null;
  status: Status;
  attainment: number;
  detail: string;
  favorable: -1 | 0 | 1;
};

function deltaText(key: IndicatorKey, delta: number | null) {
  if (delta == null) return "Pas de comparaison M-1";
  if (Math.abs(delta) < 1e-9) return "► Stable vs M-1";
  const unit = INDICATORS[key].unit;
  const v = unit === "%" ? `${(Math.round(Math.abs(delta) * 10) / 10).toLocaleString("fr-FR")} pts` : unit === "jours" ? `${(Math.round(Math.abs(delta) * 10) / 10).toLocaleString("fr-FR")} j` : `${Math.round(Math.abs(delta))}`;
  return `${delta > 0 ? "▲ +" : "▼ −"}${v} vs M-1`;
}

export type DashboardInput = {
  docs: DocRow[];
  controls: ControlRow[];
  requests: RequestRow[];
  ncs: NcRow[];
  settings: IndicatorSettings;
  filters: Filters;
  today: string;
  machines: Named[];
  versions: Named[];
  anomalyCauses: Named[];
  ncCauses: Named[];
};

export function computeDashboard(input: DashboardInput) {
  const { docs, controls, requests, ncs, settings, filters, today } = input;
  const { machineId, versionId, year, month } = filters;
  const mode = settings.delay_mode;

  const delai = delaiStats(docs, today, machineId, versionId);
  const qualite = qualiteStats(controls, machineId, versionId);
  const months = Array.from({ length: 12 }, (_, i) => monthRow(year, i + 1, requests, ncs, mode, today, machineId, versionId));
  const current = months[month - 1];
  const previous = month === 1 ? monthRow(year, 0, requests, ncs, mode, today, machineId, versionId) : months[month - 2];

  const cards: Card[] = INDICATOR_KEYS.map((key) => {
    const s = settings.items[key];
    let value: number | null;
    let prev: number | null = null;
    let detail: string;
    if (key === "delai_respect") {
      value = delai.rate;
      detail = delai.due ? `${delai.late} / ${delai.due} en retard` : "Aucun document échu";
    } else if (key === "qualite_anomalies") {
      value = qualite.rate;
      detail = qualite.controlled ? `${qualite.withAnomaly} / ${qualite.controlled} en anomalie` : "Aucun contrôle saisi";
    } else {
      value = monthlyValue(key, current);
      prev = previous.started ? monthlyValue(key, previous) : null;
      detail = "";
    }
    const delta = value != null && prev != null ? value - prev : null;
    if (!detail) detail = deltaText(key, delta);
    const favorable: -1 | 0 | 1 = delta == null || Math.abs(delta) < 1e-9 ? 0 : (delta > 0) === (s.sense === "hausse") ? 1 : -1;
    return { key, value, previous: prev, delta, status: evaluate(value, s), attainment: attainment(value, s), detail, favorable };
  });

  const synthesis = {
    measured: cards.filter((c) => c.status !== "sans_donnees").length,
    cible: cards.filter((c) => c.status === "cible").length,
    vigilance: cards.filter((c) => c.status === "vigilance").length,
    hors_cible: cards.filter((c) => c.status === "hors_cible").length,
    sans_donnees: cards.filter((c) => c.status === "sans_donnees").length,
  };

  // Matrice machine × version (toutes dates, indépendante des filtres)
  const matrix = input.machines.map((m) => {
    const cells = input.versions.map((v) => ({
      versionId: v.id,
      delai: delaiStats(docs, today, m.id, v.id),
      qualite: qualiteStats(controls, m.id, v.id),
    }));
    return { machine: m, cells, delai: delaiStats(docs, today, m.id, null), qualite: qualiteStats(controls, m.id, null) };
  });

  // Analyse par machine (filtre version uniquement) et par cause (filtres machine / version)
  const yearStart = ymd(year, 1, 1);
  const yearEnd = ymd(year, 12, 31);
  const byMachine = input.machines.map((m) => {
    const d = delaiStats(docs, today, m.id, versionId);
    const q = qualiteStats(controls, m.id, versionId);
    const mNcs = ncs.filter((n) => n.machine_id === m.id && (!versionId || n.version_id === versionId) && n.created_on >= yearStart && n.created_on <= yearEnd);
    return {
      machine: m.label,
      machineId: m.id,
      delaiRate: d.rate,
      due: d.due,
      onTime: d.onTime,
      qualiteRate: q.rate,
      controlled: q.controlled,
      withAnomaly: q.withAnomaly,
      anomaliesByCause: q.byCause,
      ncCreated: mNcs.length,
      ncOpen: mNcs.filter((n) => !n.closed_on).length,
    };
  });

  const paretoAnomalies = pareto(input.anomalyCauses.map((c) => ({ label: c.label, value: qualite.byCause[c.id] ?? 0 })));
  const yearNcs = ncs.filter((n) => matches(n, machineId, versionId) && n.created_on >= yearStart && n.created_on <= yearEnd);
  const paretoNc = pareto(input.ncCauses.map((c) => ({ label: c.label, value: yearNcs.filter((n) => n.cause_id === c.id).length })));

  // Évolution mensuelle (tableau coloré)
  const monthlyKeys: IndicatorKey[] = ["reactivite_delai", "reactivite_attente", "nc_delai", "nc_volume", "nc_ratio"];
  const evolution = monthlyKeys.map((key) => ({
    key,
    values: months.map((r) => {
      const v = monthlyValue(key, r);
      return { value: v, status: evaluate(v, settings.items[key]) };
    }),
  }));

  return { delai, qualite, months, cards, synthesis, matrix, byMachine, paretoAnomalies, paretoNc, evolution, current };
}

export function pareto(items: { label: string; value: number }[]) {
  const sorted = [...items].sort((a, b) => b.value - a.value);
  const total = sorted.reduce((s, i) => s + i.value, 0);
  let cum = 0;
  return sorted.map((i) => {
    cum += i.value;
    return { ...i, cumulative: total ? (cum / total) * 100 : null };
  });
}
