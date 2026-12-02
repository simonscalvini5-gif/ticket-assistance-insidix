import "server-only";
import ExcelJS from "exceljs";
import { formatDuration, minutesBetween } from "@/lib/format";
import type { TicketFull } from "@/lib/tickets/queries";
import { FREQUENCY_LABELS, GAIN_LABELS, STATUS_META, slaState } from "@/lib/tickets/status";
import { fullName } from "@/lib/utils";

export type Column = { header: string; key: string; width?: number; numFmt?: string };

const HEADER_FILL = "FF1E3A8A";

/** Feuille stylée : en-têtes colorés, filtres automatiques, volets figés. */
export function addSheet(wb: ExcelJS.Workbook, name: string, columns: Column[], rows: Record<string, unknown>[], brand = HEADER_FILL) {
  const ws = wb.addWorksheet(name, { views: [{ state: "frozen", ySplit: 1 }] });
  ws.columns = columns.map((c) => ({ header: c.header, key: c.key, width: c.width ?? Math.max(12, c.header.length + 2), style: c.numFmt ? { numFmt: c.numFmt } : {} }));
  rows.forEach((r) => ws.addRow(r));
  const header = ws.getRow(1);
  header.font = { bold: true, color: { argb: "FFFFFFFF" } };
  header.fill = { type: "pattern", pattern: "solid", fgColor: { argb: brand } };
  header.alignment = { vertical: "middle", wrapText: true };
  header.height = 30;
  if (rows.length) ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: columns.length } };
  ws.eachRow((row, i) => {
    if (i > 1 && i % 2 === 0) row.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF1F5F9" } };
    row.alignment = { vertical: "top", wrapText: true, ...(row.alignment ?? {}) };
  });
  return ws;
}

export function argb(hex: string) {
  return "FF" + hex.replace("#", "").toUpperCase();
}

const hours = (m: number | null) => (m == null ? null : Math.round((m / 60) * 10) / 10);
const date = (v: string | null) => (v ? new Date(v) : null);

export const TICKET_COLUMNS: Column[] = [
  { header: "Numéro", key: "number", width: 16 },
  { header: "Créé le", key: "created_at", width: 18, numFmt: "dd/mm/yyyy hh:mm" },
  { header: "Créé par", key: "creator", width: 20 },
  { header: "Type de demande", key: "type", width: 26 },
  { header: "Criticité", key: "criticality", width: 16 },
  { header: "Statut", key: "status", width: 18 },
  { header: "Atelier / ligne", key: "workshop", width: 20 },
  { header: "Poste", key: "workstation", width: 20 },
  { header: "Machine", key: "machine", width: 22 },
  { header: "Version", key: "version", width: 10 },
  { header: "Service demandeur", key: "service", width: 18 },
  { header: "Réf. pièce / OF", key: "part", width: 16 },
  { header: "Titre", key: "title", width: 40 },
  { header: "Constat / description", key: "description", width: 50 },
  { header: "Depuis", key: "started_at", width: 18, numFmt: "dd/mm/yyyy hh:mm" },
  { header: "Fréquence", key: "frequency", width: 14 },
  { header: "Déjà essayé", key: "tried", width: 36 },
  { header: "Situation actuelle (suggestion)", key: "current", width: 36 },
  { header: "Amélioration proposée", key: "proposal", width: 36 },
  { header: "Gain attendu", key: "gains", width: 22 },
  { header: "Production arrêtée", key: "stopped", width: 12 },
  { header: "Temps d'arrêt (min)", key: "downtime", width: 12 },
  { header: "Pièces impactées", key: "parts", width: 12 },
  { header: "Pièces rebutées", key: "scrapped", width: 12 },
  { header: "Personnes impactées", key: "people", width: 12 },
  { header: "En charge", key: "assignee", width: 20 },
  { header: "Délai cible (h)", key: "target_h", width: 11 },
  { header: "Échéance", key: "due_at", width: 18, numFmt: "dd/mm/yyyy hh:mm" },
  { header: "Pris en charge le", key: "taken_at", width: 18, numFmt: "dd/mm/yyyy hh:mm" },
  { header: "Délai prise en charge (h)", key: "take_h", width: 12 },
  { header: "Résolu le", key: "resolved_at", width: 18, numFmt: "dd/mm/yyyy hh:mm" },
  { header: "Délai résolution (h)", key: "resolve_h", width: 12 },
  { header: "Dans les délais", key: "on_time", width: 12 },
  { header: "Cause identifiée", key: "cause", width: 24 },
  { header: "Action réalisée", key: "action", width: 40 },
  { header: "Temps passé (min)", key: "time_spent", width: 12 },
  { header: "Clôturé / rejeté le", key: "closed_at", width: 18, numFmt: "dd/mm/yyyy hh:mm" },
  { header: "Motif de rejet", key: "rejection", width: 30 },
  { header: "Archivé", key: "archived", width: 10 },
];

export function ticketRow(t: TicketFull) {
  const sla = slaState(t);
  return {
    number: t.number,
    created_at: date(t.created_at),
    creator: t.created_by_name,
    type: t.request_type?.label,
    criticality: t.criticality?.label,
    status: STATUS_META[t.status].label,
    workshop: t.workshop?.name,
    workstation: t.workstation?.name,
    machine: t.machine?.name,
    version: t.version?.label,
    service: t.service?.label,
    part: t.part_reference,
    title: t.title,
    description: t.description,
    started_at: date(t.started_at),
    frequency: t.frequency ? FREQUENCY_LABELS[t.frequency] : null,
    tried: t.attempted_actions,
    current: t.suggestion_current,
    proposal: t.suggestion_proposal,
    gains: t.suggestion_gains.map((g) => GAIN_LABELS[g] ?? g).join(", "),
    stopped: t.production_stopped ? "Oui" : "Non",
    downtime: t.downtime_minutes ?? 0,
    parts: t.parts_impacted ?? 0,
    scrapped: t.parts_scrapped ?? 0,
    people: t.people_impacted ?? 0,
    assignee: t.assignee ? fullName(t.assignee) : null,
    target_h: hours(t.target_minutes),
    due_at: date(t.due_at),
    taken_at: date(t.taken_at),
    take_h: hours(minutesBetween(t.created_at, t.taken_at)),
    resolved_at: date(t.resolved_at),
    resolve_h: hours(minutesBetween(t.created_at, t.resolved_at)),
    on_time: sla === "met" ? "Oui" : sla === "missed" ? "Non" : sla === "overdue" ? "En retard" : "",
    cause: t.cause?.label,
    action: t.resolution_action,
    time_spent: t.time_spent_minutes,
    closed_at: date(t.closed_at),
    rejection: t.rejection_reason,
    archived: t.archived ? "Oui" : "Non",
  };
}

export async function workbookResponse(wb: ExcelJS.Workbook, filename: string) {
  const buffer = await wb.xlsx.writeBuffer();
  return new Response(buffer as ArrayBuffer, {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${filename}"; filename*=UTF-8''${encodeURIComponent(filename)}`,
      "Cache-Control": "no-store",
    },
  });
}

export function newWorkbook(siteName: string) {
  const wb = new ExcelJS.Workbook();
  wb.creator = siteName;
  wb.created = new Date();
  return wb;
}

export { formatDuration };
