import { TiltCard } from "@/components/ui/tilt-card";
import type { Card } from "@/lib/indicators/compute";
import { INDICATORS, MONTHS, STATUS_META, formatIndicator, objectiveText, type IndicatorSettings } from "@/lib/indicators/definitions";
import { cn } from "@/lib/utils";
import { Gauge, StatusPill } from "./gauge";

/** Les 7 indicateurs + la synthèse, en cartes 3D (structure du tableau de bord Excel). */
export function IndicatorCards({
  cards,
  synthesis,
  settings,
  month,
  year,
}: {
  cards: Card[];
  synthesis: { measured: number; cible: number; vigilance: number; hors_cible: number; sans_donnees: number };
  settings: IndicatorSettings;
  month: number;
  year: number;
}) {
  return (
    <div data-kpi-grid className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {cards.map((c) => {
        const def = INDICATORS[c.key];
        const trend = c.favorable === 1 ? "text-emerald-700 dark:text-emerald-400" : c.favorable === -1 ? "text-rose-700 dark:text-rose-400" : "text-subtle";
        return (
          <TiltCard key={c.key} intensity={8} depth={26}>
            <article data-pdf-block className="glass relative flex h-full flex-col overflow-hidden rounded-3xl p-5">
              <span className="absolute inset-x-0 top-0 h-1" style={{ backgroundColor: def.color }} aria-hidden />
              <p className="text-[11.5px] font-semibold uppercase tracking-[0.14em]" style={{ color: def.color }}>
                {def.category} · {def.scope === "mois" ? `${MONTHS[month - 1].toLowerCase()} ${year}` : "toutes dates"}
              </p>
              <h3 className="font-head mt-1 min-h-[2.6em] text-[17px] font-semibold leading-tight text-fg">{def.label}</h3>
              <div className="mt-3 flex items-center gap-4">
                <Gauge ratio={c.attainment} status={c.status} label={formatIndicator(def.unit, c.value)} />
                <div className="min-w-0 space-y-2">
                  <StatusPill status={c.status} />
                  <p className={cn("text-sm font-medium", def.scope === "mois" ? trend : "text-muted")}>{c.detail}</p>
                </div>
              </div>
              <p className="mt-auto border-t border-line pt-3 text-xs text-subtle">{objectiveText(def.unit, settings.items[c.key])}</p>
            </article>
          </TiltCard>
        );
      })}

      <TiltCard intensity={8} depth={26}>
        <article data-pdf-block className="relative flex h-full flex-col overflow-hidden rounded-3xl bg-[#152b5c] p-5 text-white shadow-deep">
          <p className="text-[11.5px] font-semibold uppercase tracking-[0.14em] text-accent">Synthèse</p>
          <h3 className="font-head mt-1 text-[17px] font-semibold leading-tight">Indicateurs dans la cible</h3>
          <p className="font-head mt-3 text-5xl font-bold tabular-nums">
            {synthesis.cible} <span className="text-2xl text-white/60">/ {synthesis.measured}</span>
          </p>
          <div className="mt-4 flex h-2.5 overflow-hidden rounded-full bg-white/10" role="img" aria-label={`${synthesis.cible} dans la cible, ${synthesis.vigilance} en vigilance, ${synthesis.hors_cible} hors cible, ${synthesis.sans_donnees} sans données`}>
            {(["cible", "vigilance", "hors_cible", "sans_donnees"] as const).map((k) =>
              synthesis[k] ? <span key={k} style={{ width: `${(synthesis[k] / 7) * 100}%`, backgroundColor: k === "sans_donnees" ? "rgb(255 255 255 / 0.18)" : STATUS_META[k].color }} /> : null,
            )}
          </div>
          <p className="mt-3 text-sm text-white/85">
            {synthesis.vigilance} vigilance · {synthesis.hors_cible} hors cible
          </p>
          <p className="mt-auto pt-3 text-xs text-white/60">
            {synthesis.sans_donnees ? `${synthesis.sans_donnees} indicateur(s) sans données ce mois` : "Tous les indicateurs sont mesurés"}
          </p>
        </article>
      </TiltCard>
    </div>
  );
}
