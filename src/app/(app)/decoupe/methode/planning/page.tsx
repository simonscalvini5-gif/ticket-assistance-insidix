import type { Metadata } from "next";
import { PlanningBoard, type PlanningView } from "@/components/decoupe/methode/planning-board";
import { SectionTitle } from "@/components/ui/misc";
import { nowMs } from "@/lib/format";
import { loadCutData } from "@/lib/decoupe/load";
import { loadOrderSettings, loadOrders, loadPending, loadPlanning } from "@/lib/decoupe/methode";
import { cutParamsOf } from "@/lib/decoupe/plan-utils";
import { machineImage, machinePhoto } from "@/lib/decoupe/labels";
import { computePlanning } from "@/lib/decoupe/planning";
import { addWeeks, isoWeek, weekLabel, weekMondayLabel } from "@/lib/decoupe/weeks";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Découpe · Planning" };

/** Planning des machines : barres nécessaires, à acheter (estimation du jour), bons de commande planifiés. */
export default async function DecoupePlanningPage() {
  const supabase = await createClient();
  const [data, rows, orders, pending, orderSettings] = await Promise.all([
    loadCutData(supabase, { all: true }),
    loadPlanning(supabase),
    loadOrders(supabase, 200),
    loadPending(supabase),
    loadOrderSettings(supabase),
  ]);
  const thisWeek = isoWeek(new Date(nowMs()));
  const active = data.sections.filter((s) => s.active);
  const results = computePlanning({
    rows,
    machines: Object.fromEntries(data.machines.map((m) => [m.id, m.pieces])),
    chutes: data.chutes,
    bruts: Object.fromEntries(data.sections.map((s) => [s.id, s.brutQty])),
    pending,
    lots: Object.fromEntries(data.sections.map((s) => [s.id, s.lotSize])),
    sectionOrder: data.sections.map((s) => s.id),
    params: cutParamsOf(data.settings, data.sections),
    thisWeek,
  });
  const byId = new Map(rows.map((r) => [r.id, r]));
  const machines = new Map(data.machines.map((m) => [m.id, m]));
  const view: PlanningView[] = results.map((r) => {
    const row = byId.get(r.id)!;
    const m = machines.get(row.machineId);
    const linked = orders.filter((o) => o.planningId === row.id && o.status !== "cancelled");
    const orderFrom = addWeeks(row.week, -orderSettings.leadWeeks);
    return {
      ...r,
      week: row.week,
      weekLabel: weekLabel(row.week),
      mondayLabel: weekMondayLabel(row.week),
      qty: row.qty,
      status: row.status,
      machineName: m?.name ?? "?",
      machineImage: m ? machineImage(m) : machinePhoto("cp3"),
      orders: linked.map((o) => ({ id: o.id, number: o.number, status: o.status, supplierName: o.supplierName })),
      orderFrom,
      orderFromLabel: weekLabel(orderFrom),
      due: r.future && orderFrom <= thisWeek,
    };
  });

  const weeks = Array.from({ length: 53 }, (_, i) => addWeeks(thisWeek, i)).map((w) => ({ value: w, label: `${weekLabel(w)} · ${weekMondayLabel(w)}` }));

  return (
    <section>
      <SectionTitle
        title="Planning des machines"
        aside={
          <p className="max-w-xl text-[14px] text-subtle">
            Bon de commande à créer {orderSettings.leadWeeks} semaine{orderSettings.leadWeeks > 1 ? "s" : ""} avant la fabrication, quantités recalculées le jour même.
          </p>
        }
      />
      <PlanningBoard
        rows={view}
        sections={active.map((s) => ({ id: s.id, name: s.name }))}
        machines={data.machines.filter((m) => m.active).map((m) => ({ id: m.id, name: m.name }))}
        weeks={weeks}
        defaultWeek={addWeeks(thisWeek, 2)}
      />
    </section>
  );
}
