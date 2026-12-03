"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { CalendarPlus, FileText, Trash2 } from "lucide-react";
import { addPlanning, createOrder, deletePlanning, setPlanningNothing } from "@/app/(app)/decoupe/methode/actions";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { Input, Label, Select } from "@/components/ui/form";
import { EmptyState } from "@/components/ui/misc";

import { weekMondayIso } from "@/lib/decoupe/weeks";
import { cn } from "@/lib/utils";
import { openCreatedOrders, ReceiveButton } from "./orders-list";

export type PlanningView = {
  id: string;
  week: string;
  weekLabel: string;
  mondayLabel: string;
  qty: number;
  status: "todo" | "ordered" | "nothing";
  machineName: string;
  /** Adresse du visuel de la machine */
  machineImage: string;
  future: boolean;
  need: Record<string, number>;
  withChutes: Record<string, number>;
  buy: Record<string, number>;
  /** Bons liés (un par fournisseur), hors bons annulés */
  orders: { id: string; number: string; status: "ordered" | "received" | "cancelled"; supplierName: string }[];
  orderFrom: string;
  orderFromLabel: string;
  due: boolean;
};

type Sec = { id: string; name: string };

function Chips({ obj, sections, tone }: { obj: Record<string, number>; sections: Sec[]; tone?: "buy" }) {
  const keys = sections.filter((s) => (obj[s.id] ?? 0) > 0);
  if (!keys.length) return <span className="text-[13px] text-subtle">rien</span>;
  return (
    <span className="flex flex-wrap gap-1.5">
      {keys.map((s) => (
        <span key={s.id} className={cn("rounded-full px-2.5 py-0.5 font-mono text-[12.5px] font-semibold", tone === "buy" ? "bg-accent/25 text-fg" : "bg-sunken text-muted ring-1 ring-line")}>
          {s.name} × {obj[s.id]}
        </span>
      ))}
    </span>
  );
}

export function PlanningBoard({
  rows,
  sections,
  machines,
  weeks,
  defaultWeek,
}: {
  rows: PlanningView[];
  sections: Sec[];
  machines: { id: string; name: string }[];
  weeks: { value: string; label: string }[];
  defaultWeek: string;
}) {
  const router = useRouter();
  const [week, setWeek] = useState(defaultWeek);
  const [machineId, setMachineId] = useState(machines[0]?.id ?? "");
  const [qty, setQty] = useState("1");
  const [pending, start] = useTransition();
  const [busyRow, setBusyRow] = useState<string | null>(null);

  function add(e: React.FormEvent) {
    e.preventDefault();
    start(async () => {
      const res = await addPlanning({ week, machineId, qty: Math.round(Number(qty)) });
      if (res.ok) {
        toast.success(res.message);
        router.refresh();
      } else toast.error(res.error);
    });
  }

  function createBon(r: PlanningView) {
    setBusyRow(r.id);
    start(async () => {
      const res = await createOrder({
        kind: "planned",
        ref: `Planning ${r.weekLabel} – ${r.qty > 1 ? `${r.qty} × ` : ""}${r.machineName}`,
        arrival: weekMondayIso(r.week),
        planningId: r.id,
        lines: Object.entries(r.buy).map(([section_id, q]) => ({ section_id, qty: q })),
      });
      setBusyRow(null);
      if (!res.ok) return void toast.error(res.error);
      openCreatedOrders(res.data!, router.push);
    });
  }

  function nothing(r: PlanningView, v: boolean) {
    setBusyRow(r.id);
    start(async () => {
      const res = await setPlanningNothing(r.id, v);
      setBusyRow(null);
      if (!res.ok) toast.error(res.error);
      else router.refresh();
    });
  }

  const total: Record<string, number> = {};
  rows.forEach((r) => Object.entries(r.buy).forEach(([k, v]) => (total[k] = (total[k] ?? 0) + v)));

  return (
    <div className="space-y-5">
      <Card>
        <form onSubmit={add} className="grid gap-4 p-5 sm:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_7rem_auto] sm:items-end sm:p-6">
          <div>
            <Label htmlFor="pl-week">Semaine de fabrication</Label>
            <Select id="pl-week" value={week} onChange={(e) => setWeek(e.target.value)}>
              {weeks.map((w) => (
                <option key={w.value} value={w.value}>
                  {w.label}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label htmlFor="pl-machine">Machine</Label>
            <Select id="pl-machine" value={machineId} onChange={(e) => setMachineId(e.target.value)}>
              {machines.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label htmlFor="pl-qty">Quantité</Label>
            <Input id="pl-qty" type="number" min={1} max={100} inputMode="numeric" value={qty} onChange={(e) => setQty(e.target.value)} className="font-mono" />
          </div>
          <Button type="submit" loading={pending && !busyRow} icon={<CalendarPlus className="size-4" />} className="h-12">
            Ajouter au planning
          </Button>
        </form>
      </Card>

      {rows.length === 0 ? (
        <EmptyState icon={<CalendarPlus />} title="Aucune machine planifiée" description="Choisissez une semaine, une machine et une quantité, puis « Ajouter au planning »." />
      ) : (
        <Card className="overflow-hidden">
          <div className="scroll-thin overflow-x-auto">
            <table className="w-full min-w-[980px] text-[14px]">
              <thead className="bg-sunken/70 text-left text-[12px] uppercase tracking-[0.08em] text-subtle">
                <tr>
                  <th className="px-5 py-3 font-semibold">Fabrication</th>
                  <th className="px-3 py-3 font-semibold">Machine</th>
                  <th className="px-3 py-3 text-right font-semibold">Qté</th>
                  <th className="px-3 py-3 font-semibold">
                    Barres nécessaires
                    <span className="block text-[11px] font-normal normal-case tracking-normal">sans chutes · avec chutes actuelles</span>
                  </th>
                  <th className="px-3 py-3 font-semibold">
                    À acheter<span className="block text-[11px] font-normal normal-case tracking-normal">estimation du jour</span>
                  </th>
                  <th className="px-3 py-3 font-semibold">Bon de commande</th>
                  <th className="px-5 py-3" />
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id} className={cn("border-t border-line align-top", !r.future && "opacity-55", r.future && r.due && r.status === "todo" && "bg-accent/[0.07]")}>
                    <td className="px-5 py-3.5">
                      <b className="font-head text-[17px]">{r.weekLabel}</b>
                      <span className="block text-[12.5px] text-subtle">{r.mondayLabel}</span>
                    </td>
                    <td className="px-3 py-3.5">
                      <span className="flex items-center gap-2.5">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={r.machineImage} alt="" className="h-9 w-9 object-contain" />
                        <b className="font-head text-[16px]">{r.machineName}</b>
                      </span>
                    </td>
                    <td className="px-3 py-3.5 text-right font-mono text-[16px] font-semibold">{r.qty}</td>
                    <td className="px-3 py-3.5">
                      <Chips obj={r.need} sections={sections} />
                      {r.future && (
                        <span className="mt-1.5 block text-[12.5px] text-subtle">
                          avec chutes :{" "}
                          {sections
                            .filter((s) => (r.withChutes[s.id] ?? 0) > 0)
                            .map((s) => `${s.name} × ${r.withChutes[s.id]}`)
                            .join(" · ") || "aucune barre"}
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-3.5">{r.future && r.status === "todo" ? <Chips obj={r.buy} sections={sections} tone="buy" /> : <span className="text-subtle">—</span>}</td>
                    <td className="px-3 py-3.5">
                      <OrderCell r={r} busy={busyRow === r.id} onCreate={() => createBon(r)} onNothing={(v) => nothing(r, v)} />
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <ConfirmButton
                        title={`Supprimer ${r.qty} × ${r.machineName} (${r.weekLabel}) ?`}
                        description={r.orders.length ? "Les bons de commande déjà créés restent dans la liste des bons." : undefined}
                        confirmLabel="Supprimer"
                        ariaLabel="Supprimer la ligne"
                        icon={<Trash2 className="size-4" />}
                        onConfirm={() => deletePlanning(r.id)}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-line-strong bg-sunken/50">
                  <td className="px-5 py-3.5 font-semibold" colSpan={4}>
                    Total à acheter (lignes pas encore commandées)
                  </td>
                  <td className="px-3 py-3.5" colSpan={3}>
                    <Chips obj={total} sections={sections} tone="buy" />
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}

function LinkedOrders({ orders }: { orders: PlanningView["orders"] }) {
  return (
    <span className="flex flex-col items-start gap-1.5">
      {orders.map((o) => (
        <span key={o.id} className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <Link href={`/decoupe/methode/bons/${o.id}`} className="inline-flex items-center gap-1.5 font-mono font-semibold text-brand hover:underline">
            <FileText className="size-4" /> {o.number}
          </Link>
          {o.supplierName && <span className="text-[12px] text-subtle">{o.supplierName}</span>}
          {o.status === "received" ? <span className="text-[12.5px] font-semibold text-success">Reçue ✓</span> : <ReceiveButton id={o.id} number={o.number} />}
        </span>
      ))}
    </span>
  );
}

function OrderCell({ r, busy, onCreate, onNothing }: { r: PlanningView; busy: boolean; onCreate: () => void; onNothing: (v: boolean) => void }) {
  if (r.status === "ordered") return r.orders.length ? <LinkedOrders orders={r.orders} /> : <span className="text-subtle">Commandée</span>;
  if (!r.future) return <span className="text-subtle">Fabriquée</span>;
  if (r.status === "nothing")
    return (
      <span className="flex flex-col items-start gap-1">
        <span className="text-[13px] font-medium text-success">Rien à commander ✓</span>
        <button type="button" onClick={() => onNothing(false)} disabled={busy} className="text-[12.5px] text-subtle underline-offset-2 hover:underline">
          Rétablir
        </button>
      </span>
    );
  const hasBuy = Object.keys(r.buy).length > 0;
  return (
    <span className="flex flex-col items-start gap-1.5">
      {r.orders.length > 0 && <LinkedOrders orders={r.orders} />}
      {r.due ? (
        <span className="rounded-full bg-accent/30 px-2.5 py-0.5 text-[12px] font-bold uppercase tracking-[0.06em] text-fg">À commander maintenant</span>
      ) : (
        <span className="text-[12.5px] text-subtle">à commander en {r.orderFromLabel}</span>
      )}
      {hasBuy ? (
        <Button size="sm" variant={r.due ? "primary" : "secondary"} loading={busy} icon={<FileText className="size-4" />} onClick={onCreate}>
          Créer le bon
        </Button>
      ) : (
        <Button size="sm" variant="secondary" loading={busy} onClick={() => onNothing(true)}>
          Stock suffisant ✓
        </Button>
      )}
    </span>
  );
}
