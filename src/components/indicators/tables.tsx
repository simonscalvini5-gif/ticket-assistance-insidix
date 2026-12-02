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
  if (status === "sans_donnees") return <td className="px-2 py-2.5 text-center text-subtle">–</td>;
  return (
    <td className="px-1.5 py-1.5 text-center">
      <span className="inline-block min-w-14 rounded-lg px-2 py-1 text-sm font-semibold tabular-nums" style={{ backgroundColor: m.soft, color: m.text }}>
        {value}
      </span>
    </td>
  );
}

/** « Délai & qualité par machine et version » — toutes dates, indépendant des filtres. */
export function MachineMatrix({ rows, versions, settings }: { rows: MatrixRow[]; versions: { id: string; label: string }[]; settings: IndicatorSettings }) {
  const d = settings.items.delai_respect;
  const q = settings.items.qualite_anomalies;
  const th = "px-2 py-2 text-center text-[11px] font-semibold uppercase tracking-wider text-subtle";
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[860px] border-separate border-spacing-0 text-sm">
        <thead>
          <tr>
            <th rowSpan={2} className="border-b border-line bg-sunken px-3 py-2 text-left text-[11px] font-semibold uppercase tracking-wider text-subtle">
              Machine
            </th>
            <th colSpan={versions.length + 2} className="border-b border-line bg-[#2563eb]/10 px-2 py-2 text-center text-[11px] font-bold uppercase tracking-wider text-[#2563eb]">
              Respect des délais
            </th>
            <th colSpan={versions.length + 2} className="border-b border-line bg-[#7c3aed]/10 px-2 py-2 text-center text-[11px] font-bold uppercase tracking-wider text-[#7c3aed]">
              Taux d&apos;anomalies
            </th>
          </tr>
          <tr className="bg-sunken">
            {versions.map((v) => (
              <th key={`d${v.id}`} className={th}>
                {v.label}
              </th>
            ))}
            <th className={th}>Total</th>
            <th className={cn(th, "text-left")}>Détail</th>
            {versions.map((v) => (
              <th key={`q${v.id}`} className={th}>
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
              <td className="border-b border-line px-3 py-2 font-semibold text-fg">{r.machine.label}</td>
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
          <tr className="bg-sunken text-[11px] font-semibold uppercase tracking-wider text-subtle">
            <th className="px-3 py-2.5 text-left">Indicateur</th>
            {MONTHS_SHORT.map((m, i) => (
              <th key={m} className={cn("px-1 py-2.5 text-center", i + 1 === month && "bg-accent/25 text-fg")}>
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
                    <td key={i} className={cn("border-b border-line px-1 py-1.5 text-center", i + 1 === month && "bg-accent/15")}>
                      {v.status === "sans_donnees" ? (
                        <span className="text-subtle">·</span>
                      ) : (
                        <span className="inline-block min-w-11 rounded-md px-1.5 py-0.5 text-[13px] font-semibold tabular-nums" style={{ backgroundColor: m.soft, color: m.text }}>
                          {formatIndicator(def.unit, v.value)}
                        </span>
                      )}
                    </td>
                  );
                })}
                <td className="border-b border-line px-2 py-2 text-center tabular-nums">{formatIndicator(def.unit, s.objective)}</td>
                <td className="border-b border-line px-2 py-2 text-center tabular-nums">{formatIndicator(def.unit, s.alert)}</td>
                <td className="border-b border-line px-2 py-2 text-center text-subtle">{s.sense === "hausse" ? "↑ hausse" : "↓ baisse"}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
