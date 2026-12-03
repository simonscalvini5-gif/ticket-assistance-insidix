/**
 * Indicateurs Méthodes — reprise du classeur « Indicateurs_Methodes » (onglet Paramètres).
 * Les pourcentages sont exprimés de 0 à 100.
 */

export type IndicatorKey =
  | "delai_respect"
  | "qualite_anomalies"
  | "reactivite_delai"
  | "reactivite_attente"
  | "nc_delai"
  | "nc_volume"
  | "nc_ratio";

export type Unit = "%" | "jours" | "nb";
export type Sense = "hausse" | "baisse";
export type Status = "cible" | "vigilance" | "hors_cible" | "sans_donnees";

export const INDICATOR_KEYS: IndicatorKey[] = [
  "delai_respect",
  "qualite_anomalies",
  "reactivite_delai",
  "reactivite_attente",
  "nc_delai",
  "nc_volume",
  "nc_ratio",
];

export const INDICATORS: Record<
  IndicatorKey,
  { id: number; category: string; scope: "toutes dates" | "mois"; label: string; formula: string; unit: Unit; color: string }
> = {
  delai_respect: {
    id: 1,
    category: "DÉLAI",
    scope: "toutes dates",
    label: "Respect des délais de mise à disposition",
    formula: "Dossiers disponibles à la date prévue / dossiers attendus échus × 100 – toutes dates, par machine / version",
    unit: "%",
    color: "#2c55ad",
  },
  qualite_anomalies: {
    id: 2,
    category: "QUALITÉ",
    scope: "toutes dates",
    label: "Taux d'anomalies des données industrielles",
    formula: "Dossiers présentant une anomalie Méthodes / dossiers contrôlés × 100 – toutes dates, par machine / version",
    unit: "%",
    color: "#6d5bbf",
  },
  reactivite_delai: {
    id: 3,
    category: "RÉACTIVITÉ",
    scope: "mois",
    label: "Délai moyen de traitement des demandes",
    formula: "Total des délais de traitement / demandes clôturées (mois)",
    unit: "jours",
    color: "#16897b",
  },
  reactivite_attente: {
    id: 4,
    category: "RÉACTIVITÉ",
    scope: "mois",
    label: "Volume de demandes en attente",
    formula: "Nombre de demandes non clôturées (fin de mois)",
    unit: "nb",
    color: "#16897b",
  },
  nc_delai: {
    id: 5,
    category: "NON-CONFORMITÉ",
    scope: "mois",
    label: "Délai moyen de traitement des NC",
    formula: "Total des délais de traitement / NC clôturées (mois)",
    unit: "jours",
    color: "#a2486f",
  },
  nc_volume: {
    id: 6,
    category: "NON-CONFORMITÉ",
    scope: "mois",
    label: "Volume des NC à traiter",
    formula: "Nombre de NC non clôturées (fin de mois)",
    unit: "nb",
    color: "#a2486f",
  },
  nc_ratio: {
    id: 7,
    category: "NON-CONFORMITÉ",
    scope: "mois",
    label: "NC traitées vs NC créées",
    formula: "NC clôturées dans le mois / NC créées dans le mois × 100",
    unit: "%",
    color: "#a2486f",
  },
};

export type IndicatorSetting = { objective: number; alert: number; sense: Sense };

export type IndicatorSettings = {
  year: number;
  delay_mode: "calendaires" | "ouvres";
  include_suggestions: boolean;
  items: Record<IndicatorKey, IndicatorSetting>;
};

export const DEFAULT_INDICATOR_SETTINGS: IndicatorSettings = {
  year: new Date().getFullYear(),
  delay_mode: "calendaires",
  include_suggestions: false,
  items: {
    delai_respect: { objective: 95, alert: 90, sense: "hausse" },
    qualite_anomalies: { objective: 2, alert: 5, sense: "baisse" },
    reactivite_delai: { objective: 5, alert: 10, sense: "baisse" },
    reactivite_attente: { objective: 10, alert: 20, sense: "baisse" },
    nc_delai: { objective: 15, alert: 30, sense: "baisse" },
    nc_volume: { objective: 5, alert: 10, sense: "baisse" },
    nc_ratio: { objective: 100, alert: 80, sense: "hausse" },
  },
};

export function normalizeIndicatorSettings(raw: unknown): IndicatorSettings {
  const v = (raw ?? {}) as Partial<IndicatorSettings>;
  const items = { ...DEFAULT_INDICATOR_SETTINGS.items };
  for (const k of INDICATOR_KEYS) {
    const it = v.items?.[k];
    if (it && Number.isFinite(it.objective) && Number.isFinite(it.alert)) {
      items[k] = { objective: Number(it.objective), alert: Number(it.alert), sense: it.sense === "hausse" ? "hausse" : "baisse" };
    }
  }
  return {
    year: Number.isInteger(v.year) ? Number(v.year) : DEFAULT_INDICATOR_SETTINGS.year,
    delay_mode: v.delay_mode === "ouvres" ? "ouvres" : "calendaires",
    include_suggestions: v.include_suggestions === true,
    items,
  };
}

export const STATUS_META: Record<Status, { label: string; color: string; soft: string; text: string }> = {
  cible: { label: "Dans la cible", color: "#1f9a60", soft: "#e6f3ec", text: "#17683f" },
  vigilance: { label: "Vigilance", color: "#d0901a", soft: "#f8efdc", text: "#7d5606" },
  hors_cible: { label: "Hors cible", color: "#d04545", soft: "#f8e5e5", text: "#9c2b2b" },
  sans_donnees: { label: "Pas de données", color: "#9aa1ac", soft: "#eef0f2", text: "#5d6570" },
};

export const MONTHS = ["Janvier", "Février", "Mars", "Avril", "Mai", "Juin", "Juillet", "Août", "Septembre", "Octobre", "Novembre", "Décembre"];
export const MONTHS_SHORT = ["Janv", "Févr", "Mars", "Avr", "Mai", "Juin", "Juil", "Août", "Sept", "Oct", "Nov", "Déc"];

/** Texte « Objectif ≥ 95 % · Alerte < 90 % » comme dans le classeur. */
export function objectiveText(unit: Unit, s: IndicatorSetting) {
  const fmt = (n: number) => (unit === "%" ? `${round1(n)} %` : unit === "jours" ? `${round1(n)} j` : `${Math.round(n)}`);
  return `Objectif ${s.sense === "hausse" ? "≥" : "≤"} ${fmt(s.objective)}   ·   Alerte ${s.sense === "hausse" ? "<" : ">"} ${fmt(s.alert)}`;
}

export function formatIndicator(unit: Unit, v: number | null) {
  if (v == null) return "–";
  if (unit === "%") return `${round1(v)} %`;
  if (unit === "jours") return `${round1(v)} j`;
  return `${Math.round(v)}`;
}

export function round1(n: number) {
  return (Math.round(n * 10) / 10).toLocaleString("fr-FR");
}
