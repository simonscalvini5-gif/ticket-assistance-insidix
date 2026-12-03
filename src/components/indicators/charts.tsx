"use client";

import { Bar, BarChart, CartesianGrid, ComposedChart, Legend, Line, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis, type TooltipContentProps } from "recharts";
import { ChartCard } from "@/components/dashboard/charts";
import { formatIndicator, type Unit } from "@/lib/indicators/definitions";

const AXIS = { fill: "var(--subtle)", fontSize: 11, fontFamily: "var(--font-mono)" };
const OBJ = "#d04545";
const legendText = (value: string) => <span style={{ color: "var(--muted)" }}>{value}</span>;

function Tip({ active, payload, label, unit }: Partial<TooltipContentProps<number, string>> & { unit?: Unit }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="glass-strong rounded-md px-3.5 py-2.5 text-[13px]">
      {label != null && <p className="eyebrow mb-1.5 text-fg">{label}</p>}
      {payload.map((p) => (
        <p key={String(p.dataKey)} className="flex items-center gap-2 text-muted">
          <span className="size-[7px] rounded-full" style={{ background: p.color }} />
          {p.name} : <strong className="tabular font-mono font-medium text-fg">{p.value == null ? "–" : unit ? formatIndicator(unit, Number(p.value)) : p.value}</strong>
        </p>
      ))}
    </div>
  );
}

function ObjectiveLine({ y }: { y: number }) {
  return <ReferenceLine y={y} stroke={OBJ} strokeDasharray="4 3" strokeWidth={1.25} ifOverflow="extendDomain" label={{ value: "OBJECTIF", position: "insideTopRight", fill: OBJ, fontSize: 10, fontFamily: "var(--font-mono)" }} />;
}

/** Barres par machine + objectif en pointillé rouge (respect des délais, taux d'anomalies). */
export function MachineRateChart({ title, description, data, objective, color, unit }: { title: string; description?: string; data: { name: string; value: number | null }[]; objective: number; color: string; unit: Unit }) {
  const rows = data.map((d) => ({ name: d.name, value: d.value == null ? null : Math.round(d.value * 10) / 10 }));
  return (
    <ChartCard title={title} description={description} table={{ headers: ["Machine", "Valeur"], rows: rows.map((r) => [r.name, formatIndicator(unit, r.value)]) }}>
      <ResponsiveContainer width="100%" height={260}>
        <BarChart data={rows} margin={{ top: 16, right: 12, left: -14, bottom: 0 }} barCategoryGap="30%">
          <CartesianGrid vertical={false} stroke="var(--grid)" />
          <XAxis dataKey="name" tick={AXIS} tickLine={false} axisLine={false} interval={0} />
          <YAxis tick={AXIS} tickLine={false} axisLine={false} unit={unit === "%" ? " %" : ""} domain={unit === "%" ? [0, 100] : [0, "auto"]} />
          <Tooltip cursor={{ fill: "var(--grid)" }} content={<Tip unit={unit} />} />
          <Bar dataKey="value" name={title} fill={color} radius={[6, 6, 0, 0]} maxBarSize={44} />
          <ObjectiveLine y={objective} />
        </BarChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}

/** Pareto : causes triées, % cumulé en étiquette. */
export function ParetoChart({ title, description, data, color }: { title: string; description?: string; data: { label: string; value: number; cumulative: number | null }[]; color: string }) {
  const total = data.reduce((s, d) => s + d.value, 0);
  return (
    <ChartCard title={title} description={description} table={{ headers: ["Cause", "Nombre", "% cumulé"], rows: data.map((d) => [d.label, d.value, d.cumulative == null ? "–" : `${Math.round(d.cumulative)} %`]) }}>
      {total === 0 ? (
        <div className="grid h-56 place-items-center text-sm text-subtle">Aucune donnée.</div>
      ) : (
        <ResponsiveContainer width="100%" height={Math.max(180, data.length * 38 + 20)}>
          <BarChart data={data} layout="vertical" margin={{ top: 0, right: 56, left: 8, bottom: 0 }} barCategoryGap="22%">
            <CartesianGrid horizontal={false} stroke="var(--grid)" />
            <XAxis type="number" hide allowDecimals={false} />
            <YAxis type="category" dataKey="label" width={130} tick={{ ...AXIS, fill: "var(--muted)" }} tickLine={false} axisLine={false} />
            <Tooltip cursor={{ fill: "var(--grid)" }} content={<Tip />} />
            <Bar
              dataKey="value"
              name="Nombre"
              fill={color}
              radius={[0, 6, 6, 0]}
              maxBarSize={22}
              label={{ position: "right", fill: "var(--muted)", fontSize: 12, formatter: (v: unknown) => String(v) }}
            />
          </BarChart>
        </ResponsiveContainer>
      )}
    </ChartCard>
  );
}

/** Anomalies par machine et cause première (barres empilées). */
export function StackedCausesChart({ data, causes, colors }: { data: Record<string, string | number>[]; causes: { id: string; label: string }[]; colors: string[] }) {
  return (
    <ChartCard
      title="Anomalies par machine et cause première"
      description="Toutes dates · filtre version"
      table={{ headers: ["Machine", ...causes.map((c) => c.label)], rows: data.map((r) => [String(r.machine), ...causes.map((c) => Number(r[c.id] ?? 0))]) }}
    >
      <ResponsiveContainer width="100%" height={260}>
        <BarChart data={data} margin={{ top: 8, right: 8, left: -18, bottom: 0 }} barCategoryGap="30%">
          <CartesianGrid vertical={false} stroke="var(--grid)" />
          <XAxis dataKey="machine" tick={AXIS} tickLine={false} axisLine={false} interval={0} />
          <YAxis allowDecimals={false} tick={AXIS} tickLine={false} axisLine={false} />
          <Tooltip cursor={{ fill: "var(--grid)" }} content={<Tip />} />
          <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} formatter={legendText} />
          {causes.map((c, i) => (
            <Bar key={c.id} dataKey={c.id} name={c.label} stackId="a" fill={colors[i % colors.length]} stroke="var(--surface)" strokeWidth={1} maxBarSize={44} radius={i === causes.length - 1 ? [1, 1, 0, 0] : 0} />
          ))}
        </BarChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}

/** Tendance mensuelle : barres = réalisé, pointillé rouge = objectif. */
export function MonthlyBarChart({ title, rows, objective, color, unit }: { title: string; rows: { label: string; value: number | null }[]; objective: number; color: string; unit: Unit }) {
  const data = rows.map((r) => ({ label: r.label, value: r.value == null ? null : Math.round(r.value * 10) / 10 }));
  return (
    <ChartCard title={title} description="Barres = réalisé · pointillé rouge = objectif" table={{ headers: ["Mois", "Valeur"], rows: data.map((r) => [r.label, formatIndicator(unit, r.value)]) }}>
      <ResponsiveContainer width="100%" height={240}>
        <BarChart data={data} margin={{ top: 16, right: 12, left: -16, bottom: 0 }} barCategoryGap="24%">
          <CartesianGrid vertical={false} stroke="var(--grid)" />
          <XAxis dataKey="label" tick={AXIS} tickLine={false} axisLine={false} interval={0} />
          <YAxis tick={AXIS} tickLine={false} axisLine={false} allowDecimals={unit !== "nb"} />
          <Tooltip cursor={{ fill: "var(--grid)" }} content={<Tip unit={unit} />} />
          <Bar dataKey="value" name={title} fill={color} radius={[6, 6, 0, 0]} maxBarSize={30} />
          <ObjectiveLine y={objective} />
        </BarChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}

/** NC créées vs NC traitées (barres) et NC à traiter (ligne) — un seul axe (nombre de NC). */
export function NcFlowChart({ rows }: { rows: { label: string; created: number | null; closed: number | null; pending: number | null }[] }) {
  return (
    <ChartCard
      title="NC créées vs NC traitées · NC à traiter"
      description="Barres = NC du mois · ligne = NC non clôturées en fin de mois"
      table={{ headers: ["Mois", "Créées", "Traitées", "À traiter"], rows: rows.map((r) => [r.label, r.created ?? "–", r.closed ?? "–", r.pending ?? "–"]) }}
    >
      <ResponsiveContainer width="100%" height={240}>
        <ComposedChart data={rows} margin={{ top: 12, right: 12, left: -18, bottom: 0 }} barCategoryGap="24%" barGap={2}>
          <CartesianGrid vertical={false} stroke="var(--grid)" />
          <XAxis dataKey="label" tick={AXIS} tickLine={false} axisLine={false} interval={0} />
          <YAxis allowDecimals={false} tick={AXIS} tickLine={false} axisLine={false} />
          <Tooltip cursor={{ fill: "var(--grid)" }} content={<Tip />} />
          <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} formatter={legendText} />
          <Bar dataKey="created" name="Créées" fill="#d7a9bd" radius={[6, 6, 0, 0]} maxBarSize={20} />
          <Bar dataKey="closed" name="Traitées" fill="#a2486f" radius={[6, 6, 0, 0]} maxBarSize={20} />
          <Line dataKey="pending" name="À traiter" stroke="var(--fg)" strokeWidth={1.5} dot={{ r: 3, strokeWidth: 1.5, fill: "var(--surface)" }} connectNulls={false} />
        </ComposedChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}

/** NC par machine : créées dans l'année / en cours. */
export function NcByMachineChart({ rows }: { rows: { machine: string; created: number; open: number }[] }) {
  return (
    <ChartCard title="NC par machine (créées / en cours)" description="Année sélectionnée · filtre version" table={{ headers: ["Machine", "Créées", "En cours"], rows: rows.map((r) => [r.machine, r.created, r.open]) }}>
      <ResponsiveContainer width="100%" height={240}>
        <BarChart data={rows} margin={{ top: 8, right: 8, left: -18, bottom: 0 }} barCategoryGap="28%" barGap={2}>
          <CartesianGrid vertical={false} stroke="var(--grid)" />
          <XAxis dataKey="machine" tick={AXIS} tickLine={false} axisLine={false} interval={0} />
          <YAxis allowDecimals={false} tick={AXIS} tickLine={false} axisLine={false} />
          <Tooltip cursor={{ fill: "var(--grid)" }} content={<Tip />} />
          <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} formatter={legendText} />
          <Bar dataKey="created" name="Créées" fill="#a2486f" radius={[6, 6, 0, 0]} maxBarSize={26} />
          <Bar dataKey="open" name="En cours" fill="#d7a9bd" radius={[6, 6, 0, 0]} maxBarSize={26} />
        </BarChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}
