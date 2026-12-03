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
  nouveau: { label: "Nouveau", color: "#2f63d1", badge: "border-[#2f63d1]/45 bg-[#2f63d1]/[0.08] text-fg", dot: "bg-[#2f63d1]", icon: "sparkles" },
  pris_en_charge: { label: "Pris en charge", color: "#0f8f9c", badge: "border-[#0f8f9c]/45 bg-[#0f8f9c]/[0.08] text-fg", dot: "bg-[#0f8f9c]", icon: "hard-hat" },
  en_attente_infos: { label: "En attente d'infos", color: "#c08410", badge: "border-[#c08410]/45 bg-[#c08410]/[0.08] text-fg", dot: "bg-[#c08410]", icon: "hourglass" },
  en_cours: { label: "En cours", color: "#5a5fd0", badge: "border-[#5a5fd0]/45 bg-[#5a5fd0]/[0.08] text-fg", dot: "bg-[#5a5fd0]", icon: "wrench" },
  resolu: { label: "Résolu", color: "#1f8f5b", badge: "border-[#1f8f5b]/45 bg-[#1f8f5b]/[0.08] text-fg", dot: "bg-[#1f8f5b]", icon: "circle-check" },
  cloture: { label: "Clôturé", color: "#6b7380", badge: "border-[#6b7380]/45 bg-[#6b7380]/[0.08] text-fg", dot: "bg-[#6b7380]", icon: "archive" },
  rejete: { label: "Rejeté", color: "#c94040", badge: "border-[#c94040]/45 bg-[#c94040]/[0.08] text-fg", dot: "bg-[#c94040]", icon: "circle-x" },
};

/** Étapes d'avancement affichées à l'opérateur (le rejet est traité à part). */
export const PROGRESS_STEPS: { key: TicketStatus; label: string }[] = [
  { key: "nouveau", label: "Reçu" },
  { key: "pris_en_charge", label: "Pris en charge" },
  { key: "en_cours", label: "En traitement" },
  { key: "resolu", label: "Résolu" },
  { key: "cloture", label: "Clôturé" },
];

/** Position d'un statut dans les étapes d'avancement (l'attente d'infos compte comme « en traitement »). */
export function progressIndex(status: TicketStatus): number {
  if (status === "en_attente_infos") return 2;
  if (status === "rejete") return -1;
  return PROGRESS_STEPS.findIndex((s) => s.key === status);
}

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
