import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";
import { DynamicIcon } from "@/components/ui/dynamic-icon";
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

/** Indicateur : valeur en chasse fixe, évolution vs période précédente, objectif. */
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
    <div data-pdf-block className="glass lift relative flex h-full flex-col overflow-hidden rounded-2xl p-5">
      <span className="absolute inset-x-0 top-0 h-[3px]" style={{ backgroundColor: def.color }} aria-hidden />
      <div className="flex items-center justify-between gap-3">
        <span className="eyebrow flex min-w-0 items-center gap-2.5">
          <span className="grid size-8 shrink-0 place-items-center rounded-lg" style={{ backgroundColor: `color-mix(in oklab, ${def.color} 13%, transparent)`, color: def.color }}>
            <DynamicIcon name={def.icon} className="size-4" />
          </span>
          <span className="truncate">{def.label}</span>
        </span>
        {showDelta && (
          <span
            className={cn(
              "tabular inline-flex shrink-0 items-center gap-0.5 rounded-full bg-sunken px-2 py-0.5 font-mono text-[12px] font-semibold",
              good === null ? "text-subtle" : good ? "text-success" : "text-danger",
            )}
            title="Par rapport à la période précédente"
          >
            {delta === 0 ? <Minus className="size-3" /> : delta > 0 ? <ArrowUpRight className="size-3" /> : <ArrowDownRight className="size-3" />}
            {delta === 0 ? "stable" : deltaText}
          </span>
        )}
      </div>
      <p className="tabular mt-4 font-head text-[40px] font-bold leading-none text-fg">{formatKpi(k, value)}</p>
      <p className="mt-2 text-[12.5px] text-subtle">{def.hint}</p>
      {objective && (
        <div className="mt-auto pt-4">
          {def.unit === "percent" && value != null && (
            <div className="relative mb-2 h-[6px] rounded-full bg-line">
              <div className={cn("h-full rounded-full", objectiveMet ? "bg-success" : "bg-warning")} style={{ width: `${Math.min(100, value)}%` }} />
              <span className="absolute -top-1 h-3 w-px bg-fg" style={{ left: `${Math.min(100, objective.value)}%` }} aria-hidden />
            </div>
          )}
          <p className={cn("font-mono text-[12px] font-semibold", objectiveMet == null ? "text-subtle" : objectiveMet ? "text-success" : "text-warning")}>
            Objectif : {objective.label}
          </p>
        </div>
      )}
    </div>
  );
}
