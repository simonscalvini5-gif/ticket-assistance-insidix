/** Catalogue des indicateurs et graphiques (sélection dans Paramètres › Dashboard). */

export type KpiKey =
  | "open"
  | "critical_open"
  | "avg_take"
  | "avg_resolution"
  | "on_time_rate"
  | "downtime"
  | "created"
  | "resolved"
  | "scrapped"
  | "suggestions";

export type KpiUnit = "count" | "minutes" | "percent";

export const KPI_DEFS: Record<KpiKey, { label: string; hint: string; unit: KpiUnit; better: "higher" | "lower" | "none"; icon: string; color: string }> = {
  open: { label: "Tickets ouverts", hint: "En cours de traitement, toutes dates confondues", unit: "count", better: "lower", icon: "layers", color: "#2c55ad" },
  critical_open: { label: "Critiques en cours", hint: "Tickets ouverts de criticité la plus haute", unit: "count", better: "lower", icon: "flame", color: "#c43b3b" },
  avg_take: { label: "Délai moyen de prise en charge", hint: "Création → prise en charge", unit: "minutes", better: "lower", icon: "hourglass", color: "#6d5bbf" },
  avg_resolution: { label: "Délai moyen de résolution", hint: "Création → résolution", unit: "minutes", better: "lower", icon: "calendar-clock", color: "#6d5bbf" },
  on_time_rate: { label: "Respect des délais cibles", hint: "Tickets résolus dans le délai cible", unit: "percent", better: "higher", icon: "target", color: "#1d8a57" },
  downtime: { label: "Temps d'arrêt cumulé", hint: "Somme des temps d'arrêt déclarés", unit: "minutes", better: "lower", icon: "factory", color: "#c08410" },
  created: { label: "Tickets créés", hint: "Sur la période", unit: "count", better: "none", icon: "sparkles", color: "#2c55ad" },
  resolved: { label: "Tickets résolus", hint: "Résolus sur la période", unit: "count", better: "higher", icon: "circle-check", color: "#1d8a57" },
  scrapped: { label: "Pièces rebutées", hint: "Somme déclarée sur la période", unit: "count", better: "lower", icon: "recycle", color: "#c43b3b" },
  suggestions: { label: "Suggestions proposées", hint: "Idées d'amélioration sur la période", unit: "count", better: "higher", icon: "lightbulb", color: "#16897b" },
};

export type ChartKey = "timeline" | "by_type" | "by_criticality" | "by_location" | "top_recurring" | "suggestions" | "by_status" | "downtime_by_machine";

export const CHART_DEFS: Record<ChartKey, { label: string; description: string }> = {
  timeline: { label: "Tickets par semaine / mois", description: "Créés et résolus" },
  by_type: { label: "Par catégorie", description: "Répartition par type de demande" },
  by_criticality: { label: "Par criticité", description: "Nombre de tickets par niveau" },
  by_location: { label: "Par poste / machine", description: "Les plus concernés" },
  top_recurring: { label: "Top 5 des problèmes récurrents", description: "Même machine (ou poste) et même type" },
  suggestions: { label: "Suggestions proposées vs réalisées", description: "Par semaine / mois" },
  by_status: { label: "Répartition par statut", description: "Situation des tickets de la période" },
  downtime_by_machine: { label: "Temps d'arrêt par machine", description: "Minutes cumulées" },
};

export const KPI_KEYS = Object.keys(KPI_DEFS) as KpiKey[];
export const CHART_KEYS = Object.keys(CHART_DEFS) as ChartKey[];

export const PERIODS = [
  { key: "7j", label: "7 jours", days: 7 },
  { key: "30j", label: "30 jours", days: 30 },
  { key: "90j", label: "3 mois", days: 90 },
  { key: "12m", label: "12 mois", days: 365 },
  { key: "annee", label: "Année en cours", days: 0 },
  { key: "perso", label: "Personnalisée", days: 0 },
] as const;
export type PeriodKey = (typeof PERIODS)[number]["key"];
