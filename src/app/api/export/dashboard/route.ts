import type { NextRequest } from "next/server";
import { can, getCurrentUser } from "@/lib/auth";
import { KPI_DEFS, PERIODS, type KpiKey } from "@/lib/dashboard/definitions";
import { loadDashboard, parseDashboardFilters } from "@/lib/dashboard/load";
import { addSheet, argb, newWorkbook, TICKET_COLUMNS, ticketRow, workbookResponse } from "@/lib/export/excel";
import { formatDate, formatDuration } from "@/lib/format";
import { getAppearance, getDashboardSettings } from "@/lib/settings";
import { createClient } from "@/lib/supabase/server";
import { TICKET_SELECT } from "@/lib/tickets/queries";

function kpiValue(k: KpiKey, v: number | null) {
  if (v == null) return "—";
  const unit = KPI_DEFS[k].unit;
  if (unit === "minutes") return formatDuration(v);
  if (unit === "percent") return `${Math.round(v)} %`;
  return v;
}

/** Export Excel du dashboard : synthèse, données des graphiques et liste détaillée. */
export async function GET(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user || !can(user, "export_data") || !can(user, "view_dashboard")) return new Response("Accès refusé", { status: 403 });
  const f = parseDashboardFilters(Object.fromEntries(request.nextUrl.searchParams));
  const supabase = await createClient();
  const [data, appearance, settings] = await Promise.all([loadDashboard(supabase, f), getAppearance(), getDashboardSettings()]);

  const ids = data.tickets.map((t) => t.id);
  const details = ids.length ? (await supabase.from("tickets").select(TICKET_SELECT).in("id", ids.slice(0, 5000)).order("created_at")).data ?? [] : [];

  const wb = newWorkbook(appearance.site_name);
  const brand = argb(appearance.primary_color);

  const synth = addSheet(
    wb,
    "Synthèse",
    [
      { header: "Indicateur", key: "label", width: 38 },
      { header: "Période", key: "value", width: 18 },
      { header: "Période précédente", key: "prev", width: 20 },
      { header: "Objectif", key: "objective", width: 14 },
    ],
    (Object.keys(KPI_DEFS) as KpiKey[]).map((k) => ({
      label: KPI_DEFS[k].label,
      value: kpiValue(k, data.kpis[k]),
      prev: k === "open" || k === "critical_open" ? "" : kpiValue(k, data.prevKpis[k]),
      objective:
        k === "on_time_rate"
          ? `≥ ${settings.objectives.on_time_rate} %`
          : k === "avg_take"
            ? `≤ ${formatDuration(settings.objectives.avg_take_minutes)}`
            : k === "avg_resolution"
              ? `≤ ${formatDuration(settings.objectives.avg_resolution_hours * 60)}`
              : "",
    })),
    brand,
  );
  synth.insertRow(1, [`${appearance.site_name} — Dashboard du ${formatDate(data.range.from)} au ${formatDate(data.range.to)} (${PERIODS.find((p) => p.key === f.period)?.label})`]);
  synth.getRow(1).font = { bold: true, size: 14 };
  synth.views = [{ state: "frozen", ySplit: 2 }];
  synth.autoFilter = undefined;

  addSheet(wb, "Évolution", [{ header: data.timeline.granularity === "semaine" ? "Semaine du" : "Mois", key: "label", width: 16 }, { header: "Créés", key: "crees" }, { header: "Résolus", key: "resolus" }, { header: "Critiques", key: "critiques" }], data.timeline.rows, brand);
  addSheet(wb, "Par catégorie", [{ header: "Catégorie", key: "name", width: 34 }, { header: "Tickets", key: "value" }], data.byType, brand);
  addSheet(wb, "Par criticité", [{ header: "Criticité", key: "name", width: 24 }, { header: "Tickets", key: "value" }], data.byCriticality, brand);
  addSheet(wb, "Par poste", [{ header: "Poste", key: "name", width: 28 }, { header: "Tickets", key: "value" }], data.byWorkstation, brand);
  addSheet(wb, "Par machine", [{ header: "Machine", key: "name", width: 28 }, { header: "Tickets", key: "value" }], data.byMachine, brand);
  addSheet(
    wb,
    "Problèmes récurrents",
    [
      { header: "Machine / poste", key: "place", width: 26 },
      { header: "Type", key: "type", width: 28 },
      { header: "Occurrences", key: "count" },
      { header: "Temps d'arrêt (min)", key: "downtime" },
      { header: "Tickets", key: "numbers", width: 50 },
    ],
    data.recurring.map((r) => ({ ...r, numbers: r.numbers.join(", ") })),
    brand,
  );
  addSheet(wb, "Suggestions", [{ header: "Période", key: "label", width: 16 }, { header: "Proposées", key: "proposees" }, { header: "Réalisées", key: "realisees" }], data.suggestions, brand);
  addSheet(wb, "Tickets", TICKET_COLUMNS, details.map(ticketRow), brand);

  return workbookResponse(wb, `dashboard-${new Date().toISOString().slice(0, 10)}.xlsx`);
}
