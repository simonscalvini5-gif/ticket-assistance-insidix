import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";
import { DynamicIcon } from "@/components/ui/dynamic-icon";
import { TiltCard } from "@/components/ui/tilt-card";
import { KPI_DEFS, type KpiKey } from "@/lib/dashboard/definitions";
import { formatDuration, formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";

export function formatKpi(key: KpiKey, v: number | null) {
  if (v == null) return "—";
  const unit = KPI_DEFS[key].unit;
  if (unit === "minutes") return formatDuration(v);
  if (unit === "percent") return `${Math.round(v)} %`;
  return formatNumber(v);
}

/** Indicateur en carte 3D : valeur, évolution vs période précédente, objectif. */
export function KpiCard({ k, value, previous, objective }: { k: KpiKey; value: number | null; previous: number | null; objective?: { value: number; label: string } }) {
  const def = KPI_DEFS[k];
  const showDelta = k !== "open" && k !== "critical_open" && value != null && previous != null;
  const delta = showDelta ? value! - previous! : 0;
  const good = def.better === "none" || delta === 0 ? null : (delta > 0) === (def.better === "higher");
  const deltaText =
    def.unit === "percent" ? `${delta > 0 ? "+" : ""}${Math.round(delta)} pts` : def.unit === "minutes" ? `${delta > 0 ? "+" : "−"}${formatDuration(Math.abs(delta))}` : `${delta > 0 ? "+" : ""}${formatNumber(delta)}`;

  let objectiveMet: boolean | null = null;
  if (objective && value != null) objectiveMet = def.better === "higher" ? value >= objective.value : value <= objective.value;

  return (
    <TiltCard intensity={9} depth={34}>
      <div data-pdf-block className="glass relative h-full overflow-hidden rounded-3xl p-5">
        <div className="absolute -right-8 -top-8 size-28 rounded-full opacity-25 blur-2xl" style={{ background: def.color }} aria-hidden />
        <div className="relative flex items-start justify-between gap-3">
          <span
            className="grid size-12 place-items-center rounded-2xl text-white shadow-lg"
            style={{ background: `linear-gradient(135deg, color-mix(in oklab, ${def.color} 70%, white), ${def.color})`, boxShadow: `0 12px 24px -12px ${def.color}` }}
          >
            <DynamicIcon name={def.icon} className="size-6" />
          </span>
          {showDelta && (
            <span
              className={cn(
                "inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-xs font-bold",
                good === null ? "bg-fg/5 text-subtle" : good ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300" : "bg-rose-500/15 text-rose-700 dark:text-rose-300",
              )}
              title="Par rapport à la période précédente"
            >
              {delta === 0 ? <Minus className="size-3.5" /> : delta > 0 ? <ArrowUpRight className="size-3.5" /> : <ArrowDownRight className="size-3.5" />}
              {delta === 0 ? "stable" : deltaText}
            </span>
          )}
        </div>
        <p className="relative mt-4 text-3xl font-bold tracking-tight text-fg sm:text-4xl">{formatKpi(k, value)}</p>
        <p className="relative mt-1 text-sm font-semibold text-fg">{def.label}</p>
        <p className="relative text-xs text-subtle">{def.hint}</p>
        {objective && (
          <div className="relative mt-3">
            {def.unit === "percent" && value != null && (
              <div className="mb-1.5 h-2 overflow-hidden rounded-full bg-fg/10">
                <div className={cn("h-full rounded-full", objectiveMet ? "bg-emerald-500" : "bg-amber-500")} style={{ width: `${Math.min(100, value)}%` }} />
              </div>
            )}
            <p className={cn("text-xs font-semibold", objectiveMet == null ? "text-subtle" : objectiveMet ? "text-emerald-700 dark:text-emerald-400" : "text-amber-700 dark:text-amber-400")}>
              {objectiveMet == null ? "" : objectiveMet ? "✓ " : "⚠ "}Objectif : {objective.label}
            </p>
          </div>
        )}
      </div>
    </TiltCard>
  );
}
