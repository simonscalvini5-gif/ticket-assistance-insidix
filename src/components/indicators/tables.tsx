import { evaluate } from "@/lib/indicators/compute";
import { INDICATORS, MONTHS_SHORT, STATUS_META, formatIndicator, type IndicatorKey, type IndicatorSettings, type Status } from "@/lib/indicators/definitions";
import { cn } from "@/lib/utils";

type Stat = { rate: number | null };
type MatrixRow = {
  machine: { id: string; label: string };
  cells: { versionId: string; delai: Stat & { due: number }; qualite: Stat & { controlled: number } }[];
  delai: Stat & { due: number; late: number };
  qualite: Stat & { controlled: number; withAnomaly: number };
};

function Cell({ value, status }: { value: string; status: Status }) {
  const m = STATUS_META[status];
  if (status === "sans_donnees") return <td className="border-b border-line px-2 py-2.5 text-center text-subtle">–</td>;
  return (
    <td className="border-b border-line px-1.5 py-1.5 text-center">
      <span className="tabular inline-block min-w-14 border-l-2 px-2 py-1 font-mono text-[12.5px] text-fg" style={{ borderColor: m.color, backgroundColor: `color-mix(in oklab, ${m.color} 12%, transparent)` }}>
        {value}
      </span>
    </td>
  );
}

/** « Délai & qualité par machine et version » — toutes dates, indépendant des filtres. */
export function MachineMatrix({ rows, versions, settings }: { rows: MatrixRow[]; versions: { id: string; label: string }[]; settings: IndicatorSettings }) {
  const d = settings.items.delai_respect;
  const q = settings.items.qualite_anomalies;
  const th = "border-b border-line px-2 py-2 text-center font-mono text-[10.5px] font-medium uppercase tracking-[0.1em] text-subtle";
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[860px] border-separate border-spacing-0 text-sm">
        <thead>
          <tr>
            <th rowSpan={2} className="border-b border-line bg-sunken px-3 py-2 text-left font-mono text-[10.5px] font-medium uppercase tracking-[0.1em] text-subtle">
              Machine
            </th>
            <th colSpan={versions.length + 2} className="border-b border-l border-line bg-sunken px-2 py-2 text-left font-mono text-[10.5px] font-medium uppercase tracking-[0.1em] text-fg">
              <span className="mr-2 inline-block size-[7px] rounded-full align-middle" style={{ backgroundColor: INDICATORS.delai_respect.color }} />
              Respect des délais
            </th>
            <th colSpan={versions.length + 2} className="border-b border-l border-line bg-sunken px-2 py-2 text-left font-mono text-[10.5px] font-medium uppercase tracking-[0.1em] text-fg">
              <span className="mr-2 inline-block size-[7px] rounded-full align-middle" style={{ backgroundColor: INDICATORS.qualite_anomalies.color }} />
              Taux d&apos;anomalies
            </th>
          </tr>
          <tr className="bg-sunken">
            {versions.map((v, i) => (
              <th key={`d${v.id}`} className={cn(th, i === 0 && "border-l")}>
                {v.label}
              </th>
            ))}
            <th className={th}>Total</th>
            <th className={cn(th, "text-left")}>Détail</th>
            {versions.map((v, i) => (
              <th key={`q${v.id}`} className={cn(th, i === 0 && "border-l")}>
                {v.label}
              </th>
            ))}
            <th className={th}>Total</th>
            <th className={cn(th, "text-left")}>Détail</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.machine.id} className="border-b border-line">
              <td className="border-b border-line px-3 py-2 font-medium text-fg">{r.machine.label}</td>
              {r.cells.map((c) => (
                <Cell key={`d${c.versionId}`} value={formatIndicator("%", c.delai.rate)} status={evaluate(c.delai.rate, d)} />
              ))}
              <Cell value={formatIndicator("%", r.delai.rate)} status={evaluate(r.delai.rate, d)} />
              <td className="border-b border-line px-2 py-2 text-xs text-subtle">{r.delai.due ? `${r.delai.late} en retard / ${r.delai.due} échus` : "—"}</td>
              {r.cells.map((c) => (
                <Cell key={`q${c.versionId}`} value={formatIndicator("%", c.qualite.rate)} status={evaluate(c.qualite.rate, q)} />
              ))}
              <Cell value={formatIndicator("%", r.qualite.rate)} status={evaluate(r.qualite.rate, q)} />
              <td className="border-b border-line px-2 py-2 text-xs text-subtle">{r.qualite.controlled ? `${r.qualite.withAnomaly} en anomalie / ${r.qualite.controlled} contrôlés` : "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** « Évolution mensuelle – réactivité & non-conformités » : cellules colorées par statut, mois analysé surligné. */
export function MonthlyTable({
  evolution,
  settings,
  month,
}: {
  evolution: { key: IndicatorKey; values: { value: number | null; status: Status }[] }[];
  settings: IndicatorSettings;
  month: number;
}) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[980px] border-separate border-spacing-0 text-sm">
        <thead>
          <tr className="bg-sunken font-mono text-[10.5px] font-medium uppercase tracking-[0.1em] text-subtle">
            <th className="px-3 py-2.5 text-left">Indicateur</th>
            {MONTHS_SHORT.map((m, i) => (
              <th key={m} className={cn("px-1 py-2.5 text-center", i + 1 === month && "bg-fg text-bg")}>
                {m}
              </th>
            ))}
            <th className="px-2 py-2.5 text-center">Objectif</th>
            <th className="px-2 py-2.5 text-center">Alerte</th>
            <th className="px-2 py-2.5 text-center">Sens</th>
          </tr>
        </thead>
        <tbody>
          {evolution.map((row) => {
            const def = INDICATORS[row.key];
            const s = settings.items[row.key];
            return (
              <tr key={row.key}>
                <td className="border-b border-line px-3 py-2 font-medium text-fg">
                  {def.label} <span className="text-subtle">({def.unit === "nb" ? "nb" : def.unit === "jours" ? "jours" : "%"})</span>
                </td>
                {row.values.map((v, i) => {
                  const m = STATUS_META[v.status];
                  return (
                    <td key={i} className={cn("border-b border-line px-1 py-1.5 text-center", i + 1 === month && "bg-sunken")}>
                      {v.status === "sans_donnees" ? (
                        <span className="text-subtle">·</span>
                      ) : (
                        <span className="tabular inline-block min-w-11 border-l-2 px-1.5 py-0.5 font-mono text-[12px] text-fg" style={{ borderColor: m.color, backgroundColor: `color-mix(in oklab, ${m.color} 12%, transparent)` }}>
                          {formatIndicator(def.unit, v.value)}
                        </span>
                      )}
                    </td>
                  );
                })}
                <td className="tabular border-b border-line px-2 py-2 text-center font-mono text-[12px]">{formatIndicator(def.unit, s.objective)}</td>
                <td className="tabular border-b border-line px-2 py-2 text-center font-mono text-[12px]">{formatIndicator(def.unit, s.alert)}</td>
                <td className="border-b border-line px-2 py-2 text-center font-mono text-[11px] text-subtle">{s.sense === "hausse" ? "↑ hausse" : "↓ baisse"}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
