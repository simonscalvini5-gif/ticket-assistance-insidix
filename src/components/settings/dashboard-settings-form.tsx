"use client";

import { Check } from "lucide-react";
import { useState } from "react";
import { saveAppSettings } from "@/app/(app)/methode/parametres/actions";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/form";
import { CHART_DEFS, CHART_KEYS, KPI_DEFS, KPI_KEYS } from "@/lib/dashboard/definitions";
import type { DashboardSettings } from "@/lib/settings";
import { cn } from "@/lib/utils";
import { Section } from "./section";
import { useRun } from "./use-run";

export function DashboardSettingsForm({ settings }: { settings: DashboardSettings }) {
  const { pending, run } = useRun();
  const [kpis, setKpis] = useState(settings.kpis);
  const [charts, setCharts] = useState(settings.charts);
  const [obj, setObj] = useState(settings.objectives);
  const toggle = (list: string[], set: (l: string[]) => void, key: string, ordered: string[]) =>
    set(list.includes(key) ? list.filter((k) => k !== key) : ordered.filter((k) => list.includes(k) || k === key));

  return (
    <>
      <Section title="Indicateurs affichés" description="Choisissez les KPI (cartes 3D) visibles sur le dashboard.">
        <div className="grid gap-2 sm:grid-cols-2">
          {KPI_KEYS.map((k) => (
            <Choice key={k} active={kpis.includes(k)} onClick={() => toggle(kpis, setKpis, k, KPI_KEYS)} label={KPI_DEFS[k].label} hint={KPI_DEFS[k].hint} />
          ))}
        </div>
      </Section>
      <Section title="Graphiques affichés">
        <div className="grid gap-2 sm:grid-cols-2">
          {CHART_KEYS.map((k) => (
            <Choice key={k} active={charts.includes(k)} onClick={() => toggle(charts, setCharts, k, CHART_KEYS)} label={CHART_DEFS[k].label} hint={CHART_DEFS[k].description} />
          ))}
        </div>
      </Section>
      <Section title="Objectifs" description="Affichés sous les indicateurs concernés (vert si atteint, orange sinon).">
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Respect des délais cibles (%)" htmlFor="o-rate" required>
            <Input id="o-rate" type="number" min={0} max={100} value={obj.on_time_rate} onChange={(e) => setObj({ ...obj, on_time_rate: Number(e.target.value) })} />
          </Field>
          <Field label="Prise en charge moyenne (minutes)" htmlFor="o-take" required>
            <Input id="o-take" type="number" min={1} value={obj.avg_take_minutes} onChange={(e) => setObj({ ...obj, avg_take_minutes: Number(e.target.value) })} />
          </Field>
          <Field label="Résolution moyenne (heures)" htmlFor="o-res" required>
            <Input id="o-res" type="number" min={1} value={obj.avg_resolution_hours} onChange={(e) => setObj({ ...obj, avg_resolution_hours: Number(e.target.value) })} />
          </Field>
        </div>
      </Section>
      <div className="flex justify-end">
        <Button size="lg" loading={pending} onClick={() => run(() => saveAppSettings("dashboard", { kpis, charts, objectives: obj }))}>
          Enregistrer les réglages du dashboard
        </Button>
      </div>
    </>
  );
}

function Choice({ active, onClick, label, hint }: { active: boolean; onClick: () => void; label: string; hint: string }) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={active}
      onClick={onClick}
      className={cn("flex items-start gap-3 rounded-md border p-3.5 text-left transition-colors", active ? "border-[var(--primary)] bg-[var(--primary)]/[0.06]" : "border-line bg-surface hover:border-line-strong")}
    >
      <span className={cn("mt-0.5 grid size-6 shrink-0 place-items-center rounded-lg", active ? "bg-brand text-white" : "bg-fg/10 text-transparent")}>
        <Check className="size-4" strokeWidth={3} />
      </span>
      <span>
        <span className="block font-semibold text-fg">{label}</span>
        <span className="block text-sm text-subtle">{hint}</span>
      </span>
    </button>
  );
}
