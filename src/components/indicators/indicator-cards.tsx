import type { Card } from "@/lib/indicators/compute";
import { INDICATORS, MONTHS, STATUS_META, formatIndicator, objectiveText, type IndicatorSettings } from "@/lib/indicators/definitions";
import { cn } from "@/lib/utils";
import { Gauge, StatusPill } from "./gauge";

/** Les 7 indicateurs + la synthèse, en panneaux d'instrument (structure du tableau de bord Excel). */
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
        const trend = c.favorable === 1 ? "text-success" : c.favorable === -1 ? "text-danger" : "text-subtle";
        return (
          <article key={c.key} data-pdf-block className="glass lift relative flex h-full flex-col overflow-hidden rounded-2xl p-5">
            <span className="absolute inset-x-0 top-0 h-[3px]" style={{ backgroundColor: def.color }} aria-hidden />
            <p className="eyebrow flex items-center gap-2">
              <span className="size-[7px] rounded-full shrink-0" style={{ backgroundColor: def.color }} aria-hidden />
              <span className="truncate">
                {def.category}
              </span>
              <span className="ml-auto shrink-0 normal-case tracking-normal text-subtle/80">
                {def.scope === "mois" ? `${MONTHS[month - 1].slice(0, 4).toLowerCase()}. ${year}` : "toutes dates"}
              </span>
            </p>
            <h3 className="mt-2 min-h-[2.6em] font-head text-[17px] font-semibold leading-snug text-fg">{def.label}</h3>
            <div className="mt-3 flex items-center gap-4">
              <Gauge ratio={c.attainment} status={c.status} label={formatIndicator(def.unit, c.value)} size={104} />
              <div className="min-w-0 space-y-2">
                <StatusPill status={c.status} />
                <p className={cn("text-[13px]", def.scope === "mois" ? trend : "text-muted")}>{c.detail}</p>
              </div>
            </div>
            <p className="mt-auto border-t border-line pt-3 font-mono text-[11px] text-subtle">{objectiveText(def.unit, settings.items[c.key])}</p>
          </article>
        );
      })}

      <article data-pdf-block className="bg-hero lift relative flex h-full flex-col overflow-hidden rounded-2xl p-5 text-white shadow-[var(--shadow-glass)]">
        <p className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.12em] text-white/55">
          <span className="size-[7px] rounded-full bg-accent" aria-hidden /> Synthèse
        </p>
        <h3 className="mt-2 font-head text-[17px] font-semibold leading-snug">Indicateurs dans la cible</h3>
        <p className="tabular mt-4 font-head text-[52px] font-bold leading-none">
          {synthesis.cible}
          <span className="text-[22px] text-white/45"> / {synthesis.measured}</span>
        </p>
        <div
          className="mt-5 flex h-[7px] gap-[3px]"
          role="img"
          aria-label={`${synthesis.cible} dans la cible, ${synthesis.vigilance} en vigilance, ${synthesis.hors_cible} hors cible, ${synthesis.sans_donnees} sans données`}
        >
          {(["cible", "vigilance", "hors_cible", "sans_donnees"] as const).flatMap((k) =>
            Array.from({ length: synthesis[k] }, (_, i) => (
              <span key={`${k}${i}`} className="flex-1 rounded-full" style={{ backgroundColor: k === "sans_donnees" ? "rgb(255 255 255 / 0.15)" : STATUS_META[k].color }} />
            )),
          )}
        </div>
        <p className="mt-3 font-mono text-[11px] uppercase tracking-[0.08em] text-white/70">
          {synthesis.vigilance} vigilance · {synthesis.hors_cible} hors cible
        </p>
        <p className="mt-auto pt-3 text-[12px] text-white/50">
          {synthesis.sans_donnees ? `${synthesis.sans_donnees} indicateur(s) sans données ce mois` : "Tous les indicateurs sont mesurés"}
        </p>
      </article>
    </div>
  );
}
