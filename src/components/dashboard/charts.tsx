"use client";

import { useState, type ReactNode } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  type TooltipContentProps,
} from "recharts";
import { formatDuration, formatNumber } from "@/lib/format";
import type { Recurring, Slice } from "@/lib/dashboard/compute";
import { cn } from "@/lib/utils";

const AXIS = { fill: "var(--subtle)", fontSize: 12 };
const SURFACE = "var(--bg)";
// Le texte de la légende reste dans la couleur du texte (la pastille porte la couleur de la série)
const legendText = (value: string) => <span style={{ color: "var(--muted)" }}>{value}</span>;

function ChartTooltip({ active, payload, label, unit }: Partial<TooltipContentProps<number, string>> & { unit?: "minutes" }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="glass-strong rounded-2xl px-3.5 py-2.5 text-sm">
      {label != null && <p className="mb-1 font-semibold text-fg">{label}</p>}
      {payload.map((p) => (
        <p key={String(p.dataKey) + p.name} className="flex items-center gap-2 text-muted">
          <span className="size-2.5 rounded-full" style={{ background: (p.payload as { color?: string })?.color ?? p.color }} />
          {p.name} : <strong className="text-fg">{unit === "minutes" ? formatDuration(Number(p.value)) : formatNumber(Number(p.value))}</strong>
        </p>
      ))}
    </div>
  );
}

/** Carte de graphique avec vue « tableau » accessible. */
export function ChartCard({
  title,
  description,
  children,
  table,
  className,
  action,
}: {
  title: string;
  description?: string;
  children: ReactNode;
  table?: { headers: string[]; rows: (string | number)[][] };
  className?: string;
  action?: ReactNode;
}) {
  const [showTable, setShowTable] = useState(false);
  return (
    <section data-pdf-block className={cn("glass flex flex-col rounded-3xl p-5", className)}>
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <h2 className="font-semibold text-fg">{title}</h2>
          {description && <p className="text-sm text-subtle">{description}</p>}
        </div>
        <div className="flex items-center gap-2">
          {action}
          {table && (
            <button
              type="button"
              onClick={() => setShowTable((s) => !s)}
              className="no-print rounded-xl px-2.5 py-1.5 text-xs font-semibold text-subtle ring-1 ring-line hover:text-fg"
              aria-pressed={showTable}
            >
              {showTable ? "Graphique" : "Tableau"}
            </button>
          )}
        </div>
      </div>
      {showTable && table ? (
        <div className="scroll-thin max-h-80 overflow-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-line text-xs uppercase tracking-wider text-subtle">
                {table.headers.map((h) => (
                  <th key={h} className="py-2 pr-3 font-semibold">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {table.rows.map((r, i) => (
                <tr key={i} className="border-b border-line/50 last:border-0">
                  {r.map((c, j) => (
                    <td key={j} className={cn("py-2 pr-3", j > 0 ? "tabular-nums text-fg" : "text-muted")}>
                      {c}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="min-h-64 flex-1">{children}</div>
      )}
    </section>
  );
}

export function TimelineChart({ rows, granularity }: { rows: { label: string; crees: number; resolus: number }[]; granularity: string }) {
  return (
    <ChartCard
      title={`Tickets par ${granularity}`}
      description="Créés et résolus sur la période"
      className="lg:col-span-2"
      table={{ headers: [granularity === "semaine" ? "Semaine du" : "Mois", "Créés", "Résolus"], rows: rows.map((r) => [r.label, r.crees, r.resolus]) }}
    >
      <ResponsiveContainer width="100%" height={280}>
        <BarChart data={rows} barGap={2} barCategoryGap="22%" margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke="var(--grid)" />
          <XAxis dataKey="label" tick={AXIS} tickLine={false} axisLine={false} interval="preserveStartEnd" minTickGap={12} />
          <YAxis allowDecimals={false} tick={AXIS} tickLine={false} axisLine={false} />
          <Tooltip cursor={{ fill: "var(--grid)" }} content={<ChartTooltip />} />
          <Legend iconType="circle" wrapperStyle={{ fontSize: 13 }} formatter={legendText} />
          <Bar dataKey="crees" name="Créés" fill="var(--series-1)" radius={[4, 4, 0, 0]} maxBarSize={28} />
          <Bar dataKey="resolus" name="Résolus" fill="var(--series-2)" radius={[4, 4, 0, 0]} maxBarSize={28} />
        </BarChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}

export function SuggestionsChart({ rows }: { rows: { label: string; proposees: number; realisees: number }[] }) {
  const total = rows.reduce((s, r) => s + r.proposees, 0);
  const done = rows.reduce((s, r) => s + r.realisees, 0);
  return (
    <ChartCard
      title="Suggestions proposées vs réalisées"
      description={`${total} proposée${total > 1 ? "s" : ""} · ${done} réalisée${done > 1 ? "s" : ""}`}
      table={{ headers: ["Période", "Proposées", "Réalisées"], rows: rows.map((r) => [r.label, r.proposees, r.realisees]) }}
    >
      <ResponsiveContainer width="100%" height={260}>
        <BarChart data={rows} barGap={2} barCategoryGap="22%" margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke="var(--grid)" />
          <XAxis dataKey="label" tick={AXIS} tickLine={false} axisLine={false} interval="preserveStartEnd" minTickGap={12} />
          <YAxis allowDecimals={false} tick={AXIS} tickLine={false} axisLine={false} />
          <Tooltip cursor={{ fill: "var(--grid)" }} content={<ChartTooltip />} />
          <Legend iconType="circle" wrapperStyle={{ fontSize: 13 }} formatter={legendText} />
          <Bar dataKey="proposees" name="Proposées" fill="var(--series-3)" radius={[4, 4, 0, 0]} maxBarSize={24} />
          <Bar dataKey="realisees" name="Réalisées" fill="var(--series-2)" radius={[4, 4, 0, 0]} maxBarSize={24} />
        </BarChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}

/** Anneau avec légende chiffrée (catégories : couleurs de chaque type). */
export function DonutChart({ title, description, data }: { title: string; description?: string; data: Slice[] }) {
  const total = data.reduce((s, d) => s + d.value, 0);
  return (
    <ChartCard title={title} description={description} table={{ headers: ["Catégorie", "Tickets", "%"], rows: data.map((d) => [d.name, d.value, total ? `${Math.round((d.value / total) * 100)} %` : "—"]) }}>
      {total === 0 ? (
        <Empty />
      ) : (
        <div className="flex flex-col items-center gap-4 sm:flex-row">
          <div className="relative h-56 w-56 shrink-0">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={data} dataKey="value" nameKey="name" innerRadius="62%" outerRadius="95%" paddingAngle={1.5} stroke={SURFACE} strokeWidth={2} cornerRadius={4}>
                  {data.map((d) => (
                    <Cell key={d.name} fill={d.color} />
                  ))}
                </Pie>
                <Tooltip content={<ChartTooltip />} />
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
              <div>
                <p className="text-3xl font-bold text-fg">{total}</p>
                <p className="text-xs text-subtle">tickets</p>
              </div>
            </div>
          </div>
          <ul className="w-full space-y-1.5 text-sm">
            {data.map((d) => (
              <li key={d.name} className="flex items-center gap-2">
                <span className="size-3 shrink-0 rounded-sm" style={{ backgroundColor: d.color }} />
                <span className="min-w-0 flex-1 truncate text-muted">{d.name}</span>
                <span className="font-semibold tabular-nums text-fg">{d.value}</span>
                <span className="w-10 text-right text-xs tabular-nums text-subtle">{Math.round((d.value / total) * 100)} %</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </ChartCard>
  );
}

/** Barres verticales, une couleur par entité (criticité, statut). */
export function ColumnChart({ title, description, data }: { title: string; description?: string; data: Slice[] }) {
  return (
    <ChartCard title={title} description={description} table={{ headers: ["Niveau", "Tickets"], rows: data.map((d) => [d.name, d.value]) }}>
      {data.length === 0 ? (
        <Empty />
      ) : (
        <ResponsiveContainer width="100%" height={260}>
          <BarChart data={data} margin={{ top: 18, right: 8, left: -18, bottom: 0 }} barCategoryGap="28%">
            <CartesianGrid vertical={false} stroke="var(--grid)" />
            <XAxis dataKey="name" tick={AXIS} tickLine={false} axisLine={false} interval={0} />
            <YAxis allowDecimals={false} tick={AXIS} tickLine={false} axisLine={false} />
            <Tooltip cursor={{ fill: "var(--grid)" }} content={<ChartTooltip />} />
            <Bar dataKey="value" name="Tickets" radius={[4, 4, 0, 0]} maxBarSize={56} label={{ position: "top", fill: "var(--muted)", fontSize: 12 }}>
              {data.map((d) => (
                <Cell key={d.name} fill={d.color} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      )}
    </ChartCard>
  );
}

/** Barres horizontales (classement : postes, machines, temps d'arrêt). */
export function RankingChart({
  title,
  description,
  datasets,
  unit,
  color = "var(--series-1)",
}: {
  title: string;
  description?: string;
  datasets: { key: string; label: string; data: Slice[] }[];
  unit?: "minutes";
  color?: string;
}) {
  const [active, setActive] = useState(datasets[0]?.key);
  const ds = datasets.find((d) => d.key === active) ?? datasets[0];
  const data = ds?.data ?? [];
  return (
    <ChartCard
      title={title}
      description={description}
      table={{ headers: [ds?.label ?? "", unit === "minutes" ? "Minutes" : "Tickets"], rows: data.map((d) => [d.name, d.value]) }}
      action={
        datasets.length > 1 && (
          <div className="no-print inline-flex rounded-xl bg-sunken p-0.5">
            {datasets.map((d) => (
              <button
                key={d.key}
                type="button"
                onClick={() => setActive(d.key)}
                className={cn("rounded-lg px-2.5 py-1 text-xs font-semibold", active === d.key ? "bg-surface-strong text-fg shadow" : "text-subtle")}
              >
                {d.label}
              </button>
            ))}
          </div>
        )
      }
    >
      {data.length === 0 ? (
        <Empty />
      ) : (
        <ResponsiveContainer width="100%" height={Math.max(200, data.length * 34 + 20)}>
          <BarChart data={data} layout="vertical" margin={{ top: 0, right: 40, left: 8, bottom: 0 }} barCategoryGap="22%">
            <CartesianGrid horizontal={false} stroke="var(--grid)" />
            <XAxis type="number" allowDecimals={false} tick={AXIS} tickLine={false} axisLine={false} hide />
            <YAxis type="category" dataKey="name" tick={{ ...AXIS, fill: "var(--muted)" }} tickLine={false} axisLine={false} width={140} />
            <Tooltip cursor={{ fill: "var(--grid)" }} content={<ChartTooltip unit={unit} />} />
            <Bar
              dataKey="value"
              name={unit === "minutes" ? "Temps d'arrêt" : "Tickets"}
              fill={color}
              radius={[0, 4, 4, 0]}
              maxBarSize={22}
              label={{ position: "right", fill: "var(--muted)", fontSize: 12, formatter: (v: unknown) => (unit === "minutes" ? formatDuration(Number(v)) : String(v)) }}
            />
          </BarChart>
        </ResponsiveContainer>
      )}
    </ChartCard>
  );
}

export function RecurringList({ items }: { items: Recurring[] }) {
  const max = Math.max(1, ...items.map((i) => i.count));
  return (
    <ChartCard
      title="Top 5 des problèmes récurrents"
      description="Même machine (ou poste) et même type de demande"
      table={{ headers: ["Problème", "Occurrences", "Temps d'arrêt"], rows: items.map((i) => [i.label, i.count, formatDuration(i.downtime)]) }}
    >
      {items.length === 0 ? (
        <Empty text="Aucun problème récurrent sur la période 🎉" />
      ) : (
        <ol className="space-y-3">
          {items.map((r, i) => (
            <li key={r.label} className="flex items-center gap-3">
              <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-fg/5 text-sm font-bold text-fg">{i + 1}</span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-fg">{r.place}</p>
                <p className="truncate text-xs text-subtle">
                  {r.type} · {formatDuration(r.downtime)} d&apos;arrêt · {r.numbers.slice(0, 3).join(", ")}
                  {r.numbers.length > 3 ? "…" : ""}
                </p>
                <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-fg/5">
                  <div className="h-full rounded-full" style={{ width: `${(r.count / max) * 100}%`, backgroundColor: r.color }} />
                </div>
              </div>
              <span className="text-lg font-bold tabular-nums text-fg">×{r.count}</span>
            </li>
          ))}
        </ol>
      )}
    </ChartCard>
  );
}

function Empty({ text = "Pas de données sur la période." }: { text?: string }) {
  return <div className="grid h-56 place-items-center text-sm text-subtle">{text}</div>;
}
