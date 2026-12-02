/**
 * Lecture et écriture du classeur « Indicateurs_Methodes » (même structure que le fichier Excel d'origine).
 * Onglets lus : Paramètres, Délai, Qualité, Réactivité, Non-conformités (données à partir de la ligne 6).
 * Module sans dépendance serveur : utilisé par le site (import / export) et par le script d'import.
 */
import ExcelJS from "exceljs";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { docStatus, processingDays } from "./compute";
import { INDICATOR_KEYS, INDICATORS, type IndicatorSettings, type Sense } from "./definitions";

type Client = SupabaseClient<Database>;
type Cell = ExcelJS.CellValue;

export type ParsedWorkbook = {
  settings: { year: number | null; delay_mode: "calendaires" | "ouvres" | null; items: Partial<IndicatorSettings["items"]> };
  lists: { machines: string[]; versions: string[]; anomaly_causes: string[]; nc_causes: string[]; nc_origins: string[]; services: string[] };
  documents: { machine: string; version: string | null; reference: string | null; designation: string | null; planned_date: string; available_date: string | null; comment: string | null }[];
  controls: { machine: string; version: string | null; control_date: string | null; controlled: number; anomalies: Record<string, number>; comment: string | null }[];
  requests: { number: string | null; requested_on: string; service: string | null; subject: string | null; closed_on: string | null; comment: string | null }[];
  ncs: { number: string | null; machine: string; version: string | null; cause: string | null; origin: string | null; description: string | null; created_on: string; closed_on: string | null; action: string | null }[];
  warnings: string[];
};

// ---------------------------------------------------------------------------
// Lecture des cellules
// ---------------------------------------------------------------------------
function raw(v: Cell): unknown {
  if (v && typeof v === "object" && !(v instanceof Date)) {
    if ("result" in v) return (v as { result?: unknown }).result ?? null;
    if ("richText" in v) return (v as { richText: { text: string }[] }).richText.map((r) => r.text).join("");
    if ("text" in v) return (v as { text: string }).text;
    if ("error" in v) return null;
  }
  return v;
}

function text(v: Cell): string | null {
  const r = raw(v);
  if (r == null) return null;
  const s = String(r).trim();
  return s ? s : null;
}

function num(v: Cell): number | null {
  const r = raw(v);
  if (typeof r === "number" && Number.isFinite(r)) return r;
  if (typeof r === "string" && r.trim() && Number.isFinite(Number(r.replace(",", ".")))) return Number(r.replace(",", "."));
  return null;
}

function date(v: Cell): string | null {
  const r = raw(v);
  if (r instanceof Date && !Number.isNaN(r.getTime())) {
    return `${r.getUTCFullYear()}-${String(r.getUTCMonth() + 1).padStart(2, "0")}-${String(r.getUTCDate()).padStart(2, "0")}`;
  }
  if (typeof r === "number" && r > 20000 && r < 80000) {
    const d = new Date(Date.UTC(1899, 11, 30) + Math.round(r) * 86_400_000);
    return date(d);
  }
  if (typeof r === "string") {
    const m = r.trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
    if (m) return `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
    if (/^\d{4}-\d{2}-\d{2}/.test(r)) return r.slice(0, 10);
  }
  return null;
}

function sheet(wb: ExcelJS.Workbook, ...names: string[]) {
  const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  return wb.worksheets.find((ws) => names.some((n) => norm(ws.name) === norm(n)));
}

/** Liste de référence : cellules contiguës à partir de la ligne indiquée (arrêt à la première cellule vide). */
function column(ws: ExcelJS.Worksheet, col: string, from: number, to: number) {
  const out: string[] = [];
  for (let r = from; r <= to; r++) {
    const t = text(ws.getCell(`${col}${r}`).value);
    if (!t) break;
    if (t.length <= 80 && t.toLowerCase() !== "toutes") out.push(t);
  }
  return out;
}

/** Parcourt les lignes de données (à partir de la ligne 6) en s'arrêtant après 30 lignes vides. */
function* rows(ws: ExcelJS.Worksheet, isEmpty: (r: ExcelJS.Row) => boolean) {
  let empty = 0;
  for (let i = 6; i <= Math.max(ws.rowCount, 6); i++) {
    const row = ws.getRow(i);
    if (isEmpty(row)) {
      if (++empty > 30) break;
      continue;
    }
    empty = 0;
    yield { i, row };
  }
}

// ---------------------------------------------------------------------------
// Import : lecture du classeur
// ---------------------------------------------------------------------------
export async function parseIndicatorsWorkbook(data: ArrayBuffer | Buffer): Promise<ParsedWorkbook> {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(data as ArrayBuffer);
  const warnings: string[] = [];
  const out: ParsedWorkbook = {
    settings: { year: null, delay_mode: null, items: {} },
    lists: { machines: [], versions: [], anomaly_causes: [], nc_causes: [], nc_origins: [], services: [] },
    documents: [],
    controls: [],
    requests: [],
    ncs: [],
    warnings,
  };

  const p = sheet(wb, "Paramètres", "Parametres");
  if (p) {
    out.settings.year = num(p.getCell("C4").value);
    const mode = text(p.getCell("C5").value)?.toLowerCase();
    out.settings.delay_mode = mode?.startsWith("ouvr") ? "ouvres" : mode ? "calendaires" : null;
    INDICATOR_KEYS.forEach((key, idx) => {
      const r = 9 + idx;
      const unit = text(p.getCell(`E${r}`).value);
      const sense = text(p.getCell(`F${r}`).value)?.toLowerCase();
      let objective = num(p.getCell(`G${r}`).value);
      let alert = num(p.getCell(`H${r}`).value);
      if (objective == null || alert == null) return;
      if (unit === "%" || INDICATORS[key].unit === "%") {
        if (objective <= 1.5) objective *= 100;
        if (alert <= 1.5) alert *= 100;
      }
      out.settings.items[key] = { objective: Math.round(objective * 100) / 100, alert: Math.round(alert * 100) / 100, sense: (sense === "hausse" ? "hausse" : "baisse") as Sense };
    });
    out.lists.machines = column(p, "J", 9, 60);
    out.lists.versions = column(p, "K", 9, 60);
    out.lists.anomaly_causes = column(p, "L", 10, 60);
    out.lists.nc_causes = column(p, "M", 10, 60);
    out.lists.nc_origins = column(p, "N", 10, 60);
    out.lists.services = column(p, "O", 10, 60);
  } else warnings.push("Onglet « Paramètres » introuvable : listes et objectifs non importés.");

  const d = sheet(wb, "Délai", "Delai");
  if (d) {
    for (const { i, row } of rows(d, (r) => !text(r.getCell(1).value) && !text(r.getCell(3).value) && !date(r.getCell(5).value))) {
      const machine = text(row.getCell(1).value);
      const planned = date(row.getCell(5).value);
      if (!machine) {
        warnings.push(`Délai ligne ${i} : machine manquante, ligne ignorée.`);
        continue;
      }
      if (!planned) {
        warnings.push(`Délai ligne ${i} : date prévue manquante ou invalide, ligne ignorée.`);
        continue;
      }
      out.documents.push({
        machine,
        version: text(row.getCell(2).value),
        reference: text(row.getCell(3).value),
        designation: text(row.getCell(4).value),
        planned_date: planned,
        available_date: date(row.getCell(6).value),
        comment: text(row.getCell(9).value),
      });
    }
  }

  const q = sheet(wb, "Qualité", "Qualite");
  if (q) {
    const causeHeaders = [6, 7, 8].map((c) => text(q.getCell(5, c).value) ?? out.lists.anomaly_causes[c - 6] ?? `Cause ${c - 5}`);
    for (const { i, row } of rows(q, (r) => !text(r.getCell(1).value) && num(r.getCell(4).value) == null)) {
      const machine = text(row.getCell(1).value);
      const controlled = num(row.getCell(4).value);
      if (!machine || !controlled) {
        warnings.push(`Qualité ligne ${i} : ${!machine ? "machine manquante" : "dossiers contrôlés manquants"}, ligne ignorée.`);
        continue;
      }
      const anomalies: Record<string, number> = {};
      causeHeaders.forEach((label, k) => {
        const n = num(row.getCell(6 + k).value);
        if (n) anomalies[label] = Math.max(0, Math.round(n));
      });
      const total = Object.values(anomalies).reduce((s, n) => s + n, 0);
      if (total > controlled) warnings.push(`Qualité ligne ${i} : plus de dossiers en anomalie que contrôlés.`);
      out.controls.push({ machine, version: text(row.getCell(2).value), control_date: date(row.getCell(3).value), controlled: Math.round(controlled), anomalies, comment: text(row.getCell(10).value) });
    }
  }

  const r = sheet(wb, "Réactivité", "Reactivite");
  if (r) {
    for (const { i, row } of rows(r, (x) => !date(x.getCell(2).value) && !text(x.getCell(1).value))) {
      // Lignes issues des tickets (export du site, colonne « Source ») : déjà comptées automatiquement
      if (text(row.getCell(10).value)?.toLowerCase() === "ticket") continue;
      const requested = date(row.getCell(2).value);
      if (!requested) {
        warnings.push(`Réactivité ligne ${i} : date de demande manquante, ligne ignorée.`);
        continue;
      }
      const closed = date(row.getCell(5).value);
      if (closed && closed < requested) warnings.push(`Réactivité ligne ${i} : clôture avant la demande, date de clôture ignorée.`);
      out.requests.push({
        number: text(row.getCell(1).value),
        requested_on: requested,
        service: text(row.getCell(3).value),
        subject: text(row.getCell(4).value),
        closed_on: closed && closed >= requested ? closed : null,
        comment: text(row.getCell(9).value),
      });
    }
  }

  const n = sheet(wb, "Non-conformités", "Non-conformites", "NC");
  if (n) {
    for (const { i, row } of rows(n, (x) => !text(x.getCell(2).value) && !date(x.getCell(7).value) && !text(x.getCell(1).value))) {
      const machine = text(row.getCell(2).value);
      const created = date(row.getCell(7).value);
      if (!machine || !created) {
        warnings.push(`Non-conformités ligne ${i} : ${!machine ? "machine manquante" : "date de création manquante"}, ligne ignorée.`);
        continue;
      }
      const closed = date(row.getCell(8).value);
      out.ncs.push({
        number: text(row.getCell(1).value),
        machine,
        version: text(row.getCell(3).value),
        cause: text(row.getCell(4).value),
        origin: text(row.getCell(5).value),
        description: text(row.getCell(6).value),
        created_on: created,
        closed_on: closed && closed >= created ? closed : null,
        action: text(row.getCell(12).value),
      });
    }
  }

  return out;
}

// ---------------------------------------------------------------------------
// Import : écriture en base (session utilisateur ou clé de service)
// ---------------------------------------------------------------------------
export type ImportOptions = { replace: boolean; importSettings: boolean };
export type ImportReport = { documents: number; controls: number; requests: number; ncs: number; listsAdded: number; warnings: string[] };

type RefList = "version" | "anomaly_cause" | "nc_cause" | "nc_origin" | "service";

async function ensureRefs(db: Client, list: RefList, labels: (string | null)[], report: ImportReport) {
  const { data: existing, error } = await db.from("ref_items").select("id, label, position").eq("list", list);
  if (error) throw new Error(error.message);
  const map = new Map((existing ?? []).map((e) => [e.label.toLowerCase(), e.id]));
  let pos = Math.max(0, ...(existing ?? []).map((e) => e.position));
  for (const label of labels) {
    if (!label || map.has(label.toLowerCase())) continue;
    const { data, error: e2 } = await db.from("ref_items").insert({ list, label, position: ++pos }).select("id").single();
    if (e2) throw new Error(`Liste « ${list} » : ${e2.message}`);
    map.set(label.toLowerCase(), data.id);
    report.listsAdded++;
  }
  return (label: string | null) => (label ? (map.get(label.toLowerCase()) ?? null) : null);
}

async function ensureMachines(db: Client, labels: string[], report: ImportReport) {
  const { data: existing, error } = await db.from("machines").select("id, name, position");
  if (error) throw new Error(error.message);
  const map = new Map((existing ?? []).map((e) => [e.name.toLowerCase(), e.id]));
  let pos = Math.max(0, ...(existing ?? []).map((e) => e.position));
  for (const label of labels) {
    if (!label || map.has(label.toLowerCase())) continue;
    const { data, error: e2 } = await db.from("machines").insert({ name: label, position: ++pos }).select("id").single();
    if (e2) throw new Error(`Machine « ${label} » : ${e2.message}`);
    map.set(label.toLowerCase(), data.id);
    report.listsAdded++;
  }
  return (label: string) => map.get(label.toLowerCase())!;
}

export async function applyIndicatorsImport(db: Client, parsed: ParsedWorkbook, options: ImportOptions): Promise<ImportReport> {
  const report: ImportReport = { documents: 0, controls: 0, requests: 0, ncs: 0, listsAdded: 0, warnings: [...parsed.warnings] };
  const all = <T>(xs: (T | null | undefined)[]) => xs.filter((x): x is T => x != null);

  const machineId = await ensureMachines(db, [...parsed.lists.machines, ...parsed.documents.map((d) => d.machine), ...parsed.controls.map((c) => c.machine), ...parsed.ncs.map((n) => n.machine)], report);
  const versionId = await ensureRefs(db, "version", all([...parsed.lists.versions, ...parsed.documents.map((d) => d.version), ...parsed.controls.map((c) => c.version), ...parsed.ncs.map((n) => n.version)]), report);
  const anomalyCauseId = await ensureRefs(db, "anomaly_cause", [...parsed.lists.anomaly_causes, ...parsed.controls.flatMap((c) => Object.keys(c.anomalies))], report);
  const ncCauseId = await ensureRefs(db, "nc_cause", all([...parsed.lists.nc_causes, ...parsed.ncs.map((n) => n.cause)]), report);
  const originId = await ensureRefs(db, "nc_origin", all([...parsed.lists.nc_origins, ...parsed.ncs.map((n) => n.origin)]), report);
  const serviceId = await ensureRefs(db, "service", all([...parsed.lists.services, ...parsed.requests.map((r) => r.service)]), report);

  if (options.replace) {
    for (const table of ["method_documents", "quality_controls", "method_requests", "nonconformities"] as const) {
      const { error } = await db.from(table).delete().not("id", "is", null);
      if (error) throw new Error(`Vidage de ${table} : ${error.message}`);
    }
  }

  const chunk = async <T extends object>(table: "method_documents" | "quality_controls" | "method_requests" | "nonconformities", rowsToInsert: T[]) => {
    for (let i = 0; i < rowsToInsert.length; i += 200) {
      const { error } = await db.from(table).insert(rowsToInsert.slice(i, i + 200) as never);
      if (error) throw new Error(`${table} : ${error.message}`);
    }
    return rowsToInsert.length;
  };

  report.documents = await chunk(
    "method_documents",
    parsed.documents.map((d) => ({ machine_id: machineId(d.machine), version_id: versionId(d.version), reference: d.reference, designation: d.designation, planned_date: d.planned_date, available_date: d.available_date, comment: d.comment })),
  );
  report.controls = await chunk(
    "quality_controls",
    parsed.controls.map((c) => ({
      machine_id: machineId(c.machine),
      version_id: versionId(c.version),
      control_date: c.control_date,
      controlled: c.controlled,
      anomalies: Object.fromEntries(Object.entries(c.anomalies).map(([label, n]) => [anomalyCauseId(label)!, n])),
      comment: c.comment,
    })),
  );
  report.requests = await chunk(
    "method_requests",
    parsed.requests.map((r) => ({ number: r.number, requested_on: r.requested_on, service_id: serviceId(r.service), subject: r.subject, closed_on: r.closed_on, comment: r.comment })),
  );
  report.ncs = await chunk(
    "nonconformities",
    parsed.ncs.map((n) => ({
      number: n.number ?? "",
      machine_id: machineId(n.machine),
      version_id: versionId(n.version),
      cause_id: ncCauseId(n.cause),
      origin_id: originId(n.origin),
      description: n.description,
      created_on: n.created_on,
      closed_on: n.closed_on,
      action: n.action,
    })),
  );

  if (options.importSettings && (parsed.settings.year || parsed.settings.delay_mode || Object.keys(parsed.settings.items).length)) {
    const { data: cur } = await db.from("app_settings").select("value").eq("key", "indicators").maybeSingle();
    const current = (cur?.value ?? {}) as Partial<IndicatorSettings>;
    const value = {
      ...current,
      ...(parsed.settings.year ? { year: parsed.settings.year } : {}),
      ...(parsed.settings.delay_mode ? { delay_mode: parsed.settings.delay_mode } : {}),
      items: { ...(current.items ?? {}), ...parsed.settings.items },
    };
    const { error } = await db.from("app_settings").update({ value: value as never }).eq("key", "indicators");
    if (error) throw new Error(`Réglages : ${error.message}`);
  }
  return report;
}

// ---------------------------------------------------------------------------
// Export : classeur au même format (réimportable)
// ---------------------------------------------------------------------------
export type ExportData = {
  settings: IndicatorSettings;
  machines: { id: string; label: string }[];
  refs: { id: string; list: string; label: string }[];
  documents: Database["public"]["Tables"]["method_documents"]["Row"][];
  controls: Database["public"]["Tables"]["quality_controls"]["Row"][];
  requests: { number: string | null; requested_on: string; service_id: string | null; subject: string | null; closed_on: string | null; comment: string | null; source: string }[];
  ncs: Database["public"]["Tables"]["nonconformities"]["Row"][];
  today: string;
};

const NAVY = "FF1F3F84";
const YELLOW = "FFF2B705";

function header(ws: ExcelJS.Worksheet, title: string, subtitle: string, columns: { header: string; width: number }[]) {
  ws.getCell("A1").value = title;
  ws.getCell("A1").font = { bold: true, size: 15, color: { argb: NAVY } };
  ws.getCell("A2").value = subtitle;
  ws.getCell("A2").font = { italic: true, color: { argb: "FF64748B" } };
  columns.forEach((c, i) => {
    ws.getColumn(i + 1).width = c.width;
    const cell = ws.getCell(5, i + 1);
    cell.value = c.header;
    cell.font = { bold: true, color: { argb: "FFFFFFFF" } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: NAVY } };
    cell.alignment = { vertical: "middle", wrapText: true };
    cell.border = { bottom: { style: "medium", color: { argb: YELLOW } } };
  });
  ws.getRow(5).height = 32;
  ws.views = [{ state: "frozen", ySplit: 5 }];
}

const asDate = (s: string | null) => (s ? new Date(`${s}T00:00:00Z`) : null);

export async function buildIndicatorsWorkbook(x: ExportData, siteName: string) {
  const wb = new ExcelJS.Workbook();
  wb.creator = siteName;
  wb.created = new Date();
  const ref = (id: string | null) => x.refs.find((r) => r.id === id)?.label ?? null;
  const machine = (id: string) => x.machines.find((m) => m.id === id)?.label ?? "";
  const listOf = (list: string) => x.refs.filter((r) => r.list === list).map((r) => r.label);
  const anomalyCauses = x.refs.filter((r) => r.list === "anomaly_cause").slice(0, 3);
  const dateFmt = "dd/mm/yyyy";

  // Paramètres
  const p = wb.addWorksheet("Paramètres");
  p.getCell("A1").value = "PARAMÈTRES";
  p.getCell("A1").font = { bold: true, size: 15, color: { argb: NAVY } };
  p.getCell("A4").value = "Année de suivi";
  p.getCell("C4").value = x.settings.year;
  p.getCell("A5").value = "Calcul des délais";
  p.getCell("C5").value = x.settings.delay_mode === "ouvres" ? "Ouvrés" : "Calendaires";
  ["ID", "Catégorie", "Indicateur", "Formule de calcul", "Unité", "Sens", "Objectif", "Seuil d'alerte", "", "Machines", "Versions", "Causes premières – anomalies", "Causes premières – NC", "Origines NC", "Services demandeurs"].forEach((h, i) => {
    const c = p.getCell(8, i + 1);
    c.value = h || null;
    if (h) {
      c.font = { bold: true, color: { argb: "FFFFFFFF" } };
      c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: NAVY } };
    }
  });
  INDICATOR_KEYS.forEach((key, idx) => {
    const d = INDICATORS[key];
    const s = x.settings.items[key];
    const r = 9 + idx;
    p.getRow(r).values = [d.id, d.category, d.label, d.formula, d.unit, s.sense === "hausse" ? "Hausse" : "Baisse", d.unit === "%" ? s.objective / 100 : s.objective, d.unit === "%" ? s.alert / 100 : s.alert];
    if (d.unit === "%") {
      p.getCell(r, 7).numFmt = "0%";
      p.getCell(r, 8).numFmt = "0%";
    }
  });
  const lists: [string, string[], number][] = [
    ["J", ["Toutes", ...x.machines.map((m) => m.label)], 9],
    ["K", ["Toutes", ...listOf("version")], 9],
    ["L", listOf("anomaly_cause"), 10],
    ["M", listOf("nc_cause"), 10],
    ["N", listOf("nc_origin"), 10],
    ["O", listOf("service"), 10],
  ];
  for (const [col, values, start] of lists) values.forEach((v, i) => (p.getCell(`${col}${start + i}`).value = v));
  [6, 16, 52, 70, 10, 10, 10, 12, 2, 16, 12, 26, 22, 20, 20].forEach((w, i) => (p.getColumn(i + 1).width = w));

  // Délai
  const d = wb.addWorksheet("Délai");
  header(d, "DÉLAI – Dossiers attendus par machine et version", "Une ligne par document attendu. Indicateur = documents disponibles à la date prévue / documents échus × 100, toutes dates confondues.", [
    { header: "Machine", width: 14 },
    { header: "Version", width: 10 },
    { header: "Référence document", width: 20 },
    { header: "Désignation document", width: 38 },
    { header: "Date prévue", width: 14 },
    { header: "Date de mise à disposition", width: 16 },
    { header: "Statut", width: 12 },
    { header: "Retard (j)", width: 10 },
    { header: "Commentaire", width: 36 },
  ]);
  x.documents.forEach((doc, i) => {
    const st = docStatus(doc, x.today);
    d.getRow(6 + i).values = [
      machine(doc.machine_id),
      ref(doc.version_id),
      doc.reference,
      doc.designation,
      asDate(doc.planned_date),
      asDate(doc.available_date),
      st.status === "a_lheure" ? "À l'heure" : st.status === "en_retard" ? "En retard" : "À venir",
      st.lateDays,
      doc.comment,
    ];
    d.getCell(6 + i, 5).numFmt = dateFmt;
    d.getCell(6 + i, 6).numFmt = dateFmt;
  });

  // Qualité
  const q = wb.addWorksheet("Qualité");
  header(q, "QUALITÉ – Anomalies des données industrielles par machine, version et cause première", "Une ligne par contrôle. Taux = dossiers avec anomalie / dossiers contrôlés × 100, toutes dates confondues.", [
    { header: "Machine", width: 14 },
    { header: "Version", width: 10 },
    { header: "Date du contrôle (facultative)", width: 16 },
    { header: "Dossiers contrôlés", width: 12 },
    { header: "Dossiers avec anomalie Méthodes", width: 14 },
    ...[0, 1, 2].map((k) => ({ header: anomalyCauses[k]?.label ?? `Cause ${k + 1}`, width: 14 })),
    { header: "Total anomalies", width: 12 },
    { header: "Commentaire", width: 36 },
  ]);
  x.controls.forEach((c, i) => {
    const a = (c.anomalies ?? {}) as Record<string, number>;
    q.getRow(6 + i).values = [machine(c.machine_id), ref(c.version_id), asDate(c.control_date), c.controlled, c.anomalies_total, ...[0, 1, 2].map((k) => (anomalyCauses[k] ? (a[anomalyCauses[k].id] ?? null) : null)), c.anomalies_total, c.comment];
    q.getCell(6 + i, 3).numFmt = dateFmt;
  });

  // Réactivité
  const r = wb.addWorksheet("Réactivité");
  header(r, "RÉACTIVITÉ – Journal des demandes", "Une ligne par demande (tickets du site et demandes saisies). Statut et délais calculés.", [
    { header: "N° demande", width: 16 },
    { header: "Date de la demande", width: 14 },
    { header: "Service demandeur", width: 18 },
    { header: "Objet de la demande", width: 40 },
    { header: "Date de clôture", width: 14 },
    { header: "Statut", width: 12 },
    { header: "Délai de traitement (j)", width: 12 },
    { header: "Ancienneté si en cours (j)", width: 12 },
    { header: "Commentaire", width: 30 },
    { header: "Source", width: 12 },
  ]);
  x.requests.forEach((req, i) => {
    r.getRow(6 + i).values = [
      req.number,
      asDate(req.requested_on),
      ref(req.service_id),
      req.subject,
      asDate(req.closed_on),
      req.closed_on ? "Clôturée" : "En cours",
      req.closed_on ? processingDays(req.requested_on, req.closed_on, x.settings.delay_mode) : null,
      req.closed_on ? null : processingDays(req.requested_on, x.today, "calendaires"),
      req.comment,
      req.source,
    ];
    r.getCell(6 + i, 2).numFmt = dateFmt;
    r.getCell(6 + i, 5).numFmt = dateFmt;
  });

  // Non-conformités
  const n = wb.addWorksheet("Non-conformités");
  header(n, "NON-CONFORMITÉS – Journal des NC par machine, version et cause première", "Une ligne par NC. Statut, délai et ancienneté sont calculés automatiquement.", [
    { header: "N° NC", width: 14 },
    { header: "Machine", width: 14 },
    { header: "Version", width: 10 },
    { header: "Cause première", width: 20 },
    { header: "Origine", width: 18 },
    { header: "Description de la NC", width: 40 },
    { header: "Date de création", width: 14 },
    { header: "Date de clôture", width: 14 },
    { header: "Statut", width: 12 },
    { header: "Délai de traitement (j)", width: 12 },
    { header: "Ancienneté si en cours (j)", width: 12 },
    { header: "Action / commentaire", width: 36 },
  ]);
  x.ncs.forEach((nc, i) => {
    n.getRow(6 + i).values = [
      nc.number,
      machine(nc.machine_id),
      ref(nc.version_id),
      ref(nc.cause_id),
      ref(nc.origin_id),
      nc.description,
      asDate(nc.created_on),
      asDate(nc.closed_on),
      nc.closed_on ? "Clôturée" : "En cours",
      nc.closed_on ? processingDays(nc.created_on, nc.closed_on, x.settings.delay_mode) : null,
      nc.closed_on ? null : processingDays(nc.created_on, x.today, "calendaires"),
      nc.action,
    ];
    n.getCell(6 + i, 7).numFmt = dateFmt;
    n.getCell(6 + i, 8).numFmt = dateFmt;
  });

  return wb;
}
