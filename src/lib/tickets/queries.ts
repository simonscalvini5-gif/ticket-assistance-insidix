import type { QueryData, SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { formatDateTime, formatDuration } from "@/lib/format";
import { FREQUENCY_LABELS, GAIN_LABELS } from "./status";

type Client = SupabaseClient<Database>;

export const TICKET_SELECT =
  "*, request_type:request_types(id, code, label, icon, color, is_suggestion), criticality:criticality_levels(id, code, label, color, emoji, target_minutes, position), workshop:workshops(id, name), workstation:workstations(id, name), machine:machines(id, name), cause:resolution_causes(id, label), version:ref_items!tickets_version_id_fkey(id, label), service:ref_items!tickets_requesting_service_id_fkey(id, label), assignee:profiles!tickets_assigned_to_fkey(id, first_name, last_name, email), creator:profiles!tickets_created_by_fkey(id, first_name, last_name, email, active)";

export const TICKET_LIST_SELECT =
  "id, number, title, status, created_at, updated_at, due_at, taken_at, resolved_at, closed_at, target_minutes, production_stopped, downtime_minutes, archived, created_by, created_by_name, assigned_to, request_type:request_types(id, code, label, icon, color, is_suggestion), criticality:criticality_levels(id, code, label, color, emoji, target_minutes, position), workshop:workshops(id, name), workstation:workstations(id, name), machine:machines(id, name), version:ref_items!tickets_version_id_fkey(id, label), assignee:profiles!tickets_assigned_to_fkey(id, first_name, last_name, email)";

// eslint-disable-next-line @typescript-eslint/no-unused-vars -- utilisé pour dériver les types
const fullQuery = (c: Client) => c.from("tickets").select(TICKET_SELECT);
// eslint-disable-next-line @typescript-eslint/no-unused-vars -- utilisé pour dériver les types
const listQuery = (c: Client) => c.from("tickets").select(TICKET_LIST_SELECT);

export type TicketFull = QueryData<ReturnType<typeof fullQuery>>[number];
export type TicketListItem = QueryData<ReturnType<typeof listQuery>>[number];

export function getTicketByNumber(client: Client, number: string) {
  return client.from("tickets").select(TICKET_SELECT).eq("number", number).maybeSingle();
}

export function getTicketById(client: Client, id: string) {
  return client.from("tickets").select(TICKET_SELECT).eq("id", id).maybeSingle();
}

export function ticketLocation(t: {
  workshop?: { name: string } | null;
  workstation?: { name: string } | null;
  machine?: { name: string } | null;
  version?: { label: string } | null;
}) {
  const machine = t.machine?.name ? (t.version?.label ? `${t.machine.name} ${t.version.label}` : t.machine.name) : null;
  return [t.workshop?.name, t.workstation?.name, machine].filter(Boolean).join(" › ") || "—";
}

/** Description complète en texte (e-mails, transfert, exports). */
export function ticketDescriptionText(t: TicketFull): string {
  const lines: string[] = [];
  if (t.request_type?.is_suggestion) {
    if (t.suggestion_current) lines.push(`Situation actuelle :\n${t.suggestion_current}`);
    if (t.suggestion_proposal) lines.push(`Amélioration proposée :\n${t.suggestion_proposal}`);
    if (t.suggestion_gains?.length) lines.push(`Gain attendu : ${t.suggestion_gains.map((g) => GAIN_LABELS[g] ?? g).join(", ")}`);
    if (t.suggestion_gain_details) lines.push(t.suggestion_gain_details);
  } else {
    if (t.description) lines.push(`Constat :\n${t.description}`);
    const meta: string[] = [];
    if (t.started_at) meta.push(`Depuis : ${formatDateTime(t.started_at)}`);
    if (t.frequency) meta.push(`Fréquence : ${FREQUENCY_LABELS[t.frequency]}`);
    if (meta.length) lines.push(meta.join(" · "));
    if (t.attempted_actions) lines.push(`Déjà essayé :\n${t.attempted_actions}`);
  }
  return lines.join("\n\n") || "(pas de description)";
}

export function ticketImpactText(t: TicketFull): string {
  if (t.request_type?.is_suggestion) return "";
  const parts = [
    `Production arrêtée : ${t.production_stopped ? "oui" : "non"}`,
    t.downtime_minutes ? `Temps d'arrêt : ${formatDuration(t.downtime_minutes)}` : null,
    t.parts_impacted ? `Pièces impactées : ${t.parts_impacted}` : null,
    t.parts_scrapped ? `Pièces rebutées : ${t.parts_scrapped}` : null,
    t.people_impacted ? `Personnes impactées : ${t.people_impacted}` : null,
  ].filter(Boolean);
  return parts.join(" · ");
}

/** Résumé complet (transfert, demande d'infos). */
export function ticketSummaryText(t: TicketFull): string {
  return [
    `${t.number} – ${t.title}`,
    `Type : ${t.request_type?.label ?? "—"}`,
    `Criticité : ${t.criticality?.label ?? "—"}`,
    `Localisation : ${ticketLocation(t)}`,
    t.service?.label ? `Service demandeur : ${t.service.label}` : null,
    t.part_reference ? `Référence pièce / OF : ${t.part_reference}` : null,
    `Créé par ${t.created_by_name ?? "—"} le ${formatDateTime(t.created_at)}`,
    "",
    ticketDescriptionText(t),
    ticketImpactText(t) ? `\n${ticketImpactText(t)}` : null,
  ]
    .filter((l) => l !== null)
    .join("\n");
}
