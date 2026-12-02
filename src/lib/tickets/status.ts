import type { Database } from "@/lib/supabase/database.types";

export type TicketStatus = Database["public"]["Enums"]["ticket_status"];
export type TicketFrequency = Database["public"]["Enums"]["ticket_frequency"];

export const STATUS_ORDER: TicketStatus[] = [
  "nouveau",
  "pris_en_charge",
  "en_attente_infos",
  "en_cours",
  "resolu",
  "cloture",
  "rejete",
];

export const STATUS_META: Record<TicketStatus, { label: string; color: string; badge: string; dot: string; icon: string }> = {
  nouveau: { label: "Nouveau", color: "#0ea5e9", badge: "bg-sky-500/15 text-sky-700 ring-sky-500/30 dark:text-sky-300", dot: "bg-sky-500", icon: "sparkles" },
  pris_en_charge: { label: "Pris en charge", color: "#8b5cf6", badge: "bg-violet-500/15 text-violet-700 ring-violet-500/30 dark:text-violet-300", dot: "bg-violet-500", icon: "hard-hat" },
  en_attente_infos: { label: "En attente d'infos", color: "#f59e0b", badge: "bg-amber-500/15 text-amber-800 ring-amber-500/30 dark:text-amber-300", dot: "bg-amber-500", icon: "hourglass" },
  en_cours: { label: "En cours", color: "#6366f1", badge: "bg-indigo-500/15 text-indigo-700 ring-indigo-500/30 dark:text-indigo-300", dot: "bg-indigo-500", icon: "wrench" },
  resolu: { label: "Résolu", color: "#10b981", badge: "bg-emerald-500/15 text-emerald-700 ring-emerald-500/30 dark:text-emerald-300", dot: "bg-emerald-500", icon: "circle-check" },
  cloture: { label: "Clôturé", color: "#64748b", badge: "bg-slate-500/15 text-slate-700 ring-slate-500/30 dark:text-slate-300", dot: "bg-slate-500", icon: "archive" },
  rejete: { label: "Rejeté", color: "#f43f5e", badge: "bg-rose-500/15 text-rose-700 ring-rose-500/30 dark:text-rose-300", dot: "bg-rose-500", icon: "circle-x" },
};

export const OPEN_STATUSES: TicketStatus[] = ["nouveau", "pris_en_charge", "en_attente_infos", "en_cours"];
export const DONE_STATUSES: TicketStatus[] = ["resolu", "cloture"];

export function isOpen(status: TicketStatus) {
  return OPEN_STATUSES.includes(status);
}

/** Transitions proposées dans l'interface (la base contrôle les droits). */
export const TRANSITIONS: Record<TicketStatus, TicketStatus[]> = {
  nouveau: ["pris_en_charge", "en_cours", "rejete"],
  pris_en_charge: ["en_cours", "en_attente_infos", "resolu", "rejete"],
  en_attente_infos: ["en_cours", "resolu", "rejete"],
  en_cours: ["en_attente_infos", "resolu", "rejete"],
  resolu: ["cloture", "en_cours"],
  cloture: ["en_cours"],
  rejete: ["en_cours"],
};

export const STATUS_ACTION_LABELS: Partial<Record<TicketStatus, string>> = {
  pris_en_charge: "Prendre en charge",
  en_cours: "Passer en cours",
  en_attente_infos: "Mettre en attente d'infos",
  resolu: "Marquer résolu",
  cloture: "Clôturer",
  rejete: "Rejeter",
};

export const FREQUENCY_LABELS: Record<TicketFrequency, string> = {
  premiere_fois: "Première fois",
  occasionnel: "Occasionnel",
  recurrent: "Récurrent",
  permanent: "Permanent",
};

export const GAIN_LABELS: Record<string, string> = {
  temps: "Temps",
  qualite: "Qualité",
  securite: "Sécurité",
  cout: "Coût",
};

/**
 * Situation par rapport au délai cible :
 * met / missed (ticket résolu dans / hors délai), overdue (ouvert et dépassé),
 * soon (moins de 25 % du délai restant), ok, none.
 */
export function slaState(t: {
  status: TicketStatus;
  due_at: string | null;
  resolved_at: string | null;
  target_minutes?: number | null;
}): "met" | "missed" | "overdue" | "soon" | "ok" | "none" {
  if (!t.due_at || t.status === "rejete") return "none";
  const due = new Date(t.due_at).getTime();
  if (t.resolved_at) return new Date(t.resolved_at).getTime() <= due ? "met" : "missed";
  const remaining = due - Date.now();
  if (remaining < 0) return "overdue";
  if (t.target_minutes && remaining < t.target_minutes * 60_000 * 0.25) return "soon";
  return "ok";
}
