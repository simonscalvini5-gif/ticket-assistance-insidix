import { TicketsTabs } from "@/components/tickets/tickets-tabs";
import type { Metadata } from "next";
import { Suspense } from "react";
import { FileSpreadsheet } from "lucide-react";
import { DonutChart, ColumnChart, RankingChart, RecurringList, SuggestionsChart, TimelineChart } from "@/components/dashboard/charts";
import { DashboardFilters } from "@/components/dashboard/dashboard-filters";
import { DashboardTabs } from "@/components/indicators/dashboard-tabs";
import { KpiCard } from "@/components/dashboard/kpi-card";
import { PdfExportButton } from "@/components/dashboard/pdf-export-button";
import { buttonClasses } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/misc";
import { can, requirePermission } from "@/lib/auth";
import { KPI_DEFS, PERIODS, type ChartKey, type KpiKey } from "@/lib/dashboard/definitions";
import { loadDashboard, parseDashboardFilters } from "@/lib/dashboard/load";
import { formatDate, formatDuration } from "@/lib/format";
import { getDashboardSettings } from "@/lib/settings";
import { createClient } from "@/lib/supabase/server";
import { withParams } from "@/lib/tickets/filters";

export const metadata: Metadata = { title: "Dashboard tickets" };

type SP = Promise<Record<string, string | string[] | undefined>>;

export default async function DashboardPage({ searchParams }: { searchParams: SP }) {
  const [user, params] = await Promise.all([requirePermission("view_dashboard"), searchParams]);
  const f = parseDashboardFilters(params);
  const supabase = await createClient();
  const [data, settings, workshops, types, crits] = await Promise.all([
    loadDashboard(supabase, f),
    getDashboardSettings(),
    supabase.from("workshops").select("id, name").order("position"),
    supabase.from("request_types").select("id, label").order("position"),
    supabase.from("criticality_levels").select("id, label").order("position"),
  ]);

  const kpis = settings.kpis.filter((k): k is KpiKey => k in KPI_DEFS);
  const charts = new Set(settings.charts as ChartKey[]);
  const o = settings.objectives;
  const objectives: Partial<Record<KpiKey, { value: number; label: string }>> = {
    on_time_rate: { value: o.on_time_rate, label: `≥ ${o.on_time_rate} %` },
    avg_take: { value: o.avg_take_minutes, label: `≤ ${formatDuration(o.avg_take_minutes)}` },
    avg_resolution: { value: o.avg_resolution_hours * 60, label: `≤ ${formatDuration(o.avg_resolution_hours * 60)}` },
  };

  const periodLabel = `${formatDate(data.range.from)} → ${formatDate(data.range.to)}`;
  const scopeLabel = [
    PERIODS.find((p) => p.key === f.period)?.label,
    f.workshop && workshops.data?.find((w) => w.id === f.workshop)?.name,
    f.type && types.data?.find((t) => t.id === f.type)?.label,
    f.criticality && crits.data?.find((c) => c.id === f.criticality)?.label,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <div>
      <PageHeader
        eyebrow="Bureau Méthode · Pilotage"
        title="Dashboard"
        description={`${periodLabel} — ${data.tickets.length} ticket${data.tickets.length > 1 ? "s" : ""} créé${data.tickets.length > 1 ? "s" : ""} sur la période`}
        actions={
          can(user, "export_data") && (
            <>
              <a href={`/api/export/dashboard${withParams(params, {})}`} className={buttonClasses("secondary", "md")}>
                <FileSpreadsheet className="size-4" /> Excel
              </a>
              <PdfExportButton title="Dashboard TDM" subtitle={`${scopeLabel} - du ${formatDate(data.range.from)} au ${formatDate(data.range.to)}`} filename={`dashboard-${new Date().toISOString().slice(0, 10)}.pdf`} />
            </>
          )
        }
      >
        <TicketsTabs user={user} />
        <DashboardTabs active="tickets" />
      </PageHeader>

      <Suspense>
        <DashboardFilters
          workshops={(workshops.data ?? []).map((w) => ({ id: w.id, label: w.name }))}
          types={(types.data ?? []).map((t) => ({ id: t.id, label: t.label }))}
          criticalities={(crits.data ?? []).map((c) => ({ id: c.id, label: c.label }))}
        />
      </Suspense>

      <div id="dashboard-content" className="space-y-6">
        <div data-kpi-grid className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {kpis.map((k) => (
            <KpiCard key={k} k={k} value={data.kpis[k]} previous={data.prevKpis[k]} objective={objectives[k]} />
          ))}
        </div>

        <div
          className={
            charts.has("timeline")
              ? "grid gap-6 lg:grid-cols-2 lg:[&>*:last-child:nth-child(even)]:col-span-2"
              : "grid gap-6 lg:grid-cols-2 lg:[&>*:last-child:nth-child(odd)]:col-span-2"
          }
        >
          {charts.has("timeline") && <TimelineChart rows={data.timeline.rows} granularity={data.timeline.granularity} />}
          {charts.has("by_type") && <DonutChart title="Par catégorie" description="Tickets créés sur la période" data={data.byType} />}
          {charts.has("by_criticality") && <ColumnChart title="Par criticité" description="Tickets créés sur la période" data={data.byCriticality} />}
          {charts.has("by_location") && (
            <RankingChart
              title="Par poste / machine"
              description="Les 10 plus concernés"
              datasets={[
                { key: "machine", label: "Machines", data: data.byMachine },
                { key: "poste", label: "Postes", data: data.byWorkstation },
              ]}
            />
          )}
          {charts.has("top_recurring") && <RecurringList items={data.recurring} />}
          {charts.has("suggestions") && <SuggestionsChart rows={data.suggestions} />}
          {charts.has("by_status") && <ColumnChart title="Répartition par statut" description="Tickets créés sur la période" data={data.byStatus} />}
          {charts.has("downtime_by_machine") && (
            <RankingChart
              title="Temps d'arrêt par machine"
              description="Cumul déclaré sur la période"
              unit="minutes"
              color="var(--series-4)"
              datasets={[{ key: "downtime", label: "Machines", data: data.downtime }]}
            />
          )}
        </div>
      </div>
    </div>
  );
}
