import type { Metadata } from "next";
import { Suspense } from "react";
import { ClipboardList, FileSpreadsheet } from "lucide-react";
import { PdfExportButton } from "@/components/dashboard/pdf-export-button";
import { MachineRateChart, MonthlyBarChart, NcByMachineChart, NcFlowChart, ParetoChart, StackedCausesChart } from "@/components/indicators/charts";
import { DashboardTabs } from "@/components/indicators/dashboard-tabs";
import { IndicatorFilters } from "@/components/indicators/filters";
import { IndicatorCards } from "@/components/indicators/indicator-cards";
import { MachineMatrix, MonthlyTable } from "@/components/indicators/tables";
import { buttonClasses } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/misc";
import { can, requirePermission } from "@/lib/auth";
import { INDICATORS, MONTHS } from "@/lib/indicators/definitions";
import { getIndicatorSettings, loadIndicators, parseIndicatorFilters } from "@/lib/indicators/load";
import { createClient } from "@/lib/supabase/server";
import { withParams } from "@/lib/tickets/filters";

export const metadata: Metadata = { title: "Indicateurs Méthodes" };

type SP = Promise<Record<string, string | string[] | undefined>>;

function Section({ title, note, children }: { title: string; note?: string; children: React.ReactNode }) {
  return (
    <section className="space-y-4">
      <div className="flex flex-col gap-1 border-b-2 border-accent/70 pb-2 sm:flex-row sm:items-end sm:justify-between">
        <h2 className="font-head text-2xl font-bold text-fg">{title}</h2>
        {note && <p className="text-sm text-subtle">{note}</p>}
      </div>
      {children}
    </section>
  );
}

export default async function IndicatorsDashboardPage({ searchParams }: { searchParams: SP }) {
  const [user, params] = await Promise.all([requirePermission("view_dashboard"), searchParams]);
  const supabase = await createClient();
  const settings = await getIndicatorSettings(supabase);
  const filters = parseIndicatorFilters(params, settings);
  const { dashboard: d, machines, versions, anomalyCauses, counts } = await loadIndicators(supabase, filters, settings);
  const machineLabel = machines.find((m) => m.id === filters.machineId)?.label ?? "Toutes";
  const versionLabel = versions.find((v) => v.id === filters.versionId)?.label ?? "Toutes";
  const thisYear = new Date().getFullYear();
  const years = Array.from(new Set([thisYear - 2, thisYear - 1, thisYear, settings.year, filters.year])).sort();
  const monthLabel = `${MONTHS[filters.month - 1]} ${filters.year}`;
  const causeColors = ["#7c3aed", "#a78bfa", "#c4b5fd", "#ddd6fe"];

  return (
    <div>
      <PageHeader
        eyebrow="Pilotage · Bureau Méthode"
        title="Indicateurs Méthodes"
        description={`Tableau de bord de performance · Machine : ${machineLabel} · Version : ${versionLabel} · Réactivité & NC : ${monthLabel}`}
        actions={
          <>
            {can(user, "manage_indicators") && (
              <a href="/methode/indicateurs" className={buttonClasses("accent", "md")}>
                <ClipboardList className="size-4" /> Saisir les données
              </a>
            )}
            {can(user, "export_data") && (
              <>
                <a href={`/api/export/indicateurs${withParams(params, {})}`} className={buttonClasses("secondary", "md")}>
                  <FileSpreadsheet className="size-4 text-emerald-600" /> Excel
                </a>
                <PdfExportButton title="Indicateurs Méthodes" subtitle={`Machine : ${machineLabel} - Version : ${versionLabel} - Réactivité & NC : ${monthLabel}`} filename={`indicateurs-methodes-${filters.year}-${String(filters.month).padStart(2, "0")}.pdf`} />
              </>
            )}
          </>
        }
      >
        <DashboardTabs active="indicateurs" />
        <Suspense>
          <IndicatorFilters year={filters.year} month={filters.month} machines={machines} versions={versions} years={years} delayMode={filters.delayMode} />
        </Suspense>
      </PageHeader>

      <div id="dashboard-content" className="space-y-12">
        <Section title="Indicateurs" note={`Délai & Qualité : toutes dates (filtres machine / version) · Réactivité & NC : mois de ${MONTHS[filters.month - 1].toLowerCase()}`}>
          <IndicatorCards cards={d.cards} synthesis={d.synthesis} settings={settings} month={filters.month} year={filters.year} />
          <p className="text-xs text-subtle">
            Données : {counts.documents} document(s) attendu(s), {counts.controls} contrôle(s), {counts.requests} demande(s) ({counts.ticketRequests} tickets du site + {counts.manualRequests} saisies), {counts.ncs} non-conformité(s). Délais {filters.delayMode === "ouvres" ? "en jours ouvrés" : "en jours calendaires"}.
          </p>
        </Section>

        <Section title="Délai & qualité par machine et version" note="Toutes dates · toutes machines et versions (indépendant des filtres)">
          <div data-pdf-block className="glass rounded-3xl p-3 sm:p-4">
            <MachineMatrix rows={d.matrix} versions={versions} settings={settings} />
          </div>
        </Section>

        <Section title="Délai & qualité – analyse par machine et cause" note={`Toutes dates · version : ${versionLabel} · causes filtrées sur machine : ${machineLabel}`}>
          <div className="grid gap-6 lg:grid-cols-2">
            <MachineRateChart
              title="Respect des délais par machine"
              data={d.byMachine.map((m) => ({ name: m.machine, value: m.delaiRate }))}
              objective={settings.items.delai_respect.objective}
              color={INDICATORS.delai_respect.color}
              unit="%"
            />
            <MachineRateChart
              title="Taux d'anomalies par machine"
              data={d.byMachine.map((m) => ({ name: m.machine, value: m.qualiteRate }))}
              objective={settings.items.qualite_anomalies.objective}
              color={INDICATORS.qualite_anomalies.color}
              unit="%"
            />
            <ParetoChart title="Pareto – anomalies par cause première" description="Dossiers en anomalie, toutes dates" data={d.paretoAnomalies} color="#7c3aed" />
            <StackedCausesChart
              causes={anomalyCauses}
              colors={causeColors}
              data={d.byMachine.map((m) => ({ machine: m.machine, ...Object.fromEntries(anomalyCauses.map((c) => [c.id, m.anomaliesByCause[c.id] ?? 0])) }))}
            />
          </div>
        </Section>

        <Section title="Évolution mensuelle – réactivité & non-conformités" note="Vert = dans la cible · orange = vigilance · rouge = hors cible · mois analysé surligné">
          <div data-pdf-block className="glass rounded-3xl p-3 sm:p-4">
            <MonthlyTable evolution={d.evolution} settings={settings} month={filters.month} />
          </div>
        </Section>

        <Section title="Tendances mensuelles" note={`Année ${filters.year}`}>
          <div className="grid gap-6 lg:grid-cols-2">
            <MonthlyBarChart title="Délai moyen de traitement des demandes (j)" rows={d.months.map((m) => ({ label: m.label, value: m.requestsAvgDelay }))} objective={settings.items.reactivite_delai.objective} color="#0891b2" unit="jours" />
            <MonthlyBarChart title="Volume de demandes en attente" rows={d.months.map((m) => ({ label: m.label, value: m.requestsPending }))} objective={settings.items.reactivite_attente.objective} color="#67b7cf" unit="nb" />
            <MonthlyBarChart title="Délai moyen de traitement des NC (j)" rows={d.months.map((m) => ({ label: m.label, value: m.ncAvgDelay }))} objective={settings.items.nc_delai.objective} color="#db2777" unit="jours" />
            <NcFlowChart rows={d.months.map((m) => ({ label: m.label, created: m.ncCreated, closed: m.ncClosed, pending: m.ncPending }))} />
            <ParetoChart title="Pareto – NC par cause première" description={`NC créées en ${filters.year}`} data={d.paretoNc} color="#db2777" />
            <NcByMachineChart rows={d.byMachine.map((m) => ({ machine: m.machine, created: m.ncCreated, open: m.ncOpen }))} />
          </div>
        </Section>
      </div>
    </div>
  );
}
