import type { NextRequest } from "next/server";
import { can, getCurrentUser } from "@/lib/auth";
import { localDate } from "@/lib/indicators/compute";
import { INDICATORS, MONTHS, STATUS_META, formatIndicator, objectiveText } from "@/lib/indicators/definitions";
import { buildIndicatorsWorkbook } from "@/lib/indicators/excel";
import { getIndicatorSettings, loadIndicators, parseIndicatorFilters, todayParis } from "@/lib/indicators/load";
import { workbookResponse } from "@/lib/export/excel";
import { getAppearance } from "@/lib/settings";
import { createClient } from "@/lib/supabase/server";

/** Export du classeur « Indicateurs Méthodes » (même format que le fichier d'origine, réimportable). */
export async function GET(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user || !can(user, "export_data") || !(can(user, "view_dashboard") || can(user, "manage_indicators"))) return new Response("Accès refusé", { status: 403 });
  const supabase = await createClient();
  const settings = await getIndicatorSettings(supabase);
  const filters = parseIndicatorFilters(Object.fromEntries(request.nextUrl.searchParams), settings);

  const [machines, refs, docs, controls, requests, ncs, tickets, appearance, computed] = await Promise.all([
    supabase.from("machines").select("id, name").order("position"),
    supabase.from("ref_items").select("id, list, label").order("position"),
    supabase.from("method_documents").select("*").order("planned_date"),
    supabase.from("quality_controls").select("*").order("control_date"),
    supabase.from("method_requests").select("*").order("requested_on"),
    supabase.from("nonconformities").select("*").order("created_on"),
    supabase.from("tickets").select("number, title, created_at, resolved_at, closed_at, requesting_service_id, request_type:request_types(is_suggestion)").order("created_at"),
    getAppearance(),
    loadIndicators(supabase, filters, settings),
  ]);

  const ticketRows = (tickets.data ?? [])
    .filter((t) => settings.include_suggestions || !t.request_type?.is_suggestion)
    .map((t) => ({ number: t.number, requested_on: localDate(t.created_at)!, service_id: t.requesting_service_id, subject: t.title, closed_on: localDate(t.resolved_at ?? t.closed_at), comment: null, source: "Ticket" }));

  const wb = await buildIndicatorsWorkbook(
    {
      settings: { ...settings, delay_mode: filters.delayMode },
      machines: (machines.data ?? []).map((m) => ({ id: m.id, label: m.name })),
      refs: refs.data ?? [],
      documents: docs.data ?? [],
      controls: controls.data ?? [],
      requests: [...(requests.data ?? []).map((r) => ({ ...r, source: "Saisie" })), ...ticketRows],
      ncs: ncs.data ?? [],
      today: todayParis(),
    },
    appearance.site_name,
  );

  // Onglet « Tableau de bord » : valeurs calculées pour les filtres choisis
  const ws = wb.addWorksheet("Tableau de bord", { views: [{ showGridLines: false }] });
  wb.worksheets.splice(0, 0, wb.worksheets.splice(wb.worksheets.indexOf(ws), 1)[0]);
  const machineLabel = computed.machines.find((m) => m.id === filters.machineId)?.label ?? "Toutes";
  const versionLabel = computed.versions.find((v) => v.id === filters.versionId)?.label ?? "Toutes";
  ws.getCell("B2").value = "Indicateurs Méthodes";
  ws.getCell("B2").font = { bold: true, size: 18, color: { argb: "FF1F3F84" } };
  ws.getCell("B3").value = `Tableau de bord de performance · Machine : ${machineLabel} · Version : ${versionLabel} · Réactivité & NC : ${MONTHS[filters.month - 1]} ${filters.year}`;
  ws.getCell("B3").font = { italic: true, color: { argb: "FF64748B" } };
  const header = ["Catégorie", "Indicateur", "Valeur", "Statut", "Détail", "Objectif / alerte"];
  header.forEach((h, i) => {
    const c = ws.getCell(5, i + 2);
    c.value = h;
    c.font = { bold: true, color: { argb: "FFFFFFFF" } };
    c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1F3F84" } };
  });
  computed.dashboard.cards.forEach((card, i) => {
    const def = INDICATORS[card.key];
    const r = 6 + i;
    ws.getRow(r).values = [null, `${def.category} · ${def.scope}`, def.label, formatIndicator(def.unit, card.value), STATUS_META[card.status].label, card.detail, objectiveText(def.unit, settings.items[card.key])];
    const st = ws.getCell(r, 5);
    st.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF" + STATUS_META[card.status].soft.replace("#", "").toUpperCase() } };
    st.font = { bold: true, color: { argb: "FF" + STATUS_META[card.status].text.replace("#", "").toUpperCase() } };
  });
  const s = computed.dashboard.synthesis;
  ws.getCell("B14").value = "Synthèse";
  ws.getCell("B14").font = { bold: true };
  ws.getCell("C14").value = `${s.cible} / ${s.measured} indicateurs dans la cible · ${s.vigilance} vigilance · ${s.hors_cible} hors cible · ${s.sans_donnees} sans données`;
  [2, 24, 46, 12, 16, 26, 36].forEach((w, i) => (ws.getColumn(i + 1).width = w));

  const stamp = new Date().toISOString().slice(0, 10);
  return workbookResponse(wb, `Indicateurs_Methodes-${stamp}.xlsx`);
}
