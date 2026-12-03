"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { toast } from "sonner";
import { Calculator, FileText } from "lucide-react";
import { createOrder } from "@/app/(app)/decoupe/methode/actions";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/form";
import { Modal } from "@/components/ui/modal";
import { formatEuro, machinePhoto, shortName } from "@/lib/decoupe/labels";
import type { CutData } from "@/lib/decoupe/load";
import { machinePieces, newBarsBySection, optimise, roundLot } from "@/lib/decoupe/optimise";
import { cn } from "@/lib/utils";
import { Stepper } from "../atelier";
import { SectionVisual } from "../visuals";

/**
 * Commande immédiate : choisir les machines à fabriquer, calculer les barres à acheter
 * (chutes du stock d'abord, puis barres en stock et commandes déjà passées), ajuster, valider.
 */
export function OrderBuilder({
  data,
  pending,
  prices,
  nextNumber,
}: {
  data: CutData;
  pending: Record<string, number>;
  prices: Record<string, { supplierRef: string; unitPrice: number }>;
  nextNumber: string;
}) {
  const router = useRouter();
  const { sections, machines, settings } = data;
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [need, setNeed] = useState<Record<string, number> | null>(null);
  const [qty, setQty] = useState<Record<string, string>>({});
  const [ref, setRef] = useState("");
  const [confirm, setConfirm] = useState(false);
  const [saving, start] = useTransition();
  const order = useMemo(() => sections.map((s) => s.id), [sections]);

  const chosen = machines.filter((m) => (counts[m.id] ?? 0) > 0);
  const autoRef = chosen.map((m) => (counts[m.id] > 1 ? `${m.name} × ${counts[m.id]}` : m.name)).join(" + ");

  function compute() {
    if (!chosen.length) {
      toast.error("Choisissez au moins une machine (bouton +).");
      return;
    }
    const pieces = machinePieces(chosen.map((m) => ({ pieces: m.pieces, count: counts[m.id] })));
    const bars = optimise(pieces, data.chutes, order, { barLength: settings.barLength, kerf: settings.kerf });
    const n = newBarsBySection(bars);
    setNeed(n);
    const q: Record<string, string> = {};
    for (const s of sections) {
      const miss = Math.max(0, (n[s.id] ?? 0) - s.brutQty - (pending[s.id] ?? 0));
      q[s.id] = String(roundLot(miss, s.lotSize));
    }
    setQty(q);
    if (!ref) setRef(autoRef);
  }

  const lines = sections.map((s) => ({ s, qty: Math.max(0, Math.round(Number(qty[s.id] ?? 0)) || 0) }));
  const total = lines.reduce((t, l) => t + l.qty, 0);
  const totalHt = lines.reduce((t, l) => t + l.qty * (prices[l.s.id]?.unitPrice ?? 0), 0);

  function validate() {
    start(async () => {
      const res = await createOrder({
        kind: "immediate",
        ref: ref.trim() || autoRef || "Commande",
        arrival: null,
        lines: lines.filter((l) => l.qty > 0).map((l) => ({ section_id: l.s.id, qty: l.qty })),
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(`Bon de commande ${res.data!.number} créé. Les barres entreront en stock à la réception.`);
      setConfirm(false);
      setCounts({});
      setNeed(null);
      setQty({});
      setRef("");
      router.push(`/decoupe/methode/bons/${res.data!.id}`);
    });
  }

  return (
    <Card className="overflow-hidden">
      <div className="p-5 sm:p-7">
        <p className="text-[14.5px] text-muted">
          <b className="text-fg">1.</b> Machines à fabriquer
        </p>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {machines.map((m) => {
            const c = counts[m.id] ?? 0;
            return (
              <div key={m.id} className={cn("flex items-center gap-4 rounded-2xl px-4 py-3 ring-1 transition-colors", c ? "bg-primary/[0.05] ring-primary/40" : "bg-sunken/60 ring-line")}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={machinePhoto(m.image)} alt="" className="h-16 w-16 object-contain" />
                <div className="min-w-0 flex-1">
                  <p className="font-head text-[19px] font-bold text-fg">{m.name}</p>
                  <Stepper value={c} min={0} max={50} onChange={(v) => setCounts((x) => ({ ...x, [m.id]: v }))} label={`Nombre de ${m.name}`} />
                </div>
              </div>
            );
          })}
        </div>
        <Button className="mt-4" icon={<Calculator className="size-4" />} onClick={compute}>
          Calculer les barres à acheter
        </Button>
        <p className="mt-2 text-[13px] text-subtle">Les pièces sont placées d&apos;abord dans les chutes du stock, puis dans des barres neuves ; le besoin est comparé aux barres en stock et aux commandes pas encore reçues.</p>
      </div>

      <div className="border-t border-line px-5 py-5 sm:px-7">
        <p className="text-[14.5px] text-muted">
          <b className="text-fg">2.</b> Barres à commander <span className="text-subtle">(modifiables ; arrondies au lot d&apos;achat)</span>
        </p>
        <div className="scroll-thin mt-3 overflow-x-auto">
          <table className="w-full min-w-[640px] text-[14.5px]">
            <thead>
              <tr className="text-left text-[12.5px] uppercase tracking-[0.08em] text-subtle">
                <th className="py-2 pr-3 font-semibold">Section</th>
                <th className="px-3 py-2 text-right font-semibold">Nécessaires</th>
                <th className="px-3 py-2 text-right font-semibold">En stock</th>
                <th className="px-3 py-2 text-right font-semibold">À recevoir</th>
                <th className="px-3 py-2 text-right font-semibold">À commander</th>
                <th className="py-2 pl-3 text-right font-semibold">Montant HT</th>
              </tr>
            </thead>
            <tbody>
              {lines.map(({ s, qty: q }) => (
                <tr key={s.id} className={cn("border-t border-line", q > 0 && "bg-accent/[0.06]")}>
                  <td className="py-2 pr-3">
                    <span className="flex items-center gap-3">
                      <SectionVisual name={s.name} family={s.family} className="h-8 w-11" />
                      <span>
                        <b className="block font-head text-[16px] leading-tight">{shortName(s.name)}</b>
                        <span className="text-[12px] text-subtle">{s.family === "goulotte" ? "Goulotte" : "Profilé"}</span>
                      </span>
                    </span>
                  </td>
                  <td className="px-3 text-right font-mono">{need ? (need[s.id] ?? 0) : "—"}</td>
                  <td className={cn("px-3 text-right font-mono", s.brutQty <= settings.alertThreshold && "font-semibold text-danger")}>{s.brutQty}</td>
                  <td className="px-3 text-right font-mono text-muted">{pending[s.id] ?? 0}</td>
                  <td className="px-3 text-right">
                    <Input
                      type="number"
                      min={0}
                      step={s.lotSize}
                      inputMode="numeric"
                      value={qty[s.id] ?? "0"}
                      onChange={(e) => setQty((x) => ({ ...x, [s.id]: e.target.value }))}
                      aria-label={`Barres ${s.name} à commander`}
                      className="ml-auto h-10 w-24 text-right font-mono"
                    />
                    {s.lotSize > 1 && <span className="mt-0.5 block text-[11.5px] text-subtle">lot de {s.lotSize}</span>}
                  </td>
                  <td className="py-2 pl-3 text-right font-mono text-muted">{q && prices[s.id]?.unitPrice ? formatEuro(q * prices[s.id].unitPrice) : "—"}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-line-strong font-semibold">
                <td className="py-3 pr-3" colSpan={4}>
                  Total
                </td>
                <td className="px-3 text-right font-mono">{total}</td>
                <td className="py-3 pl-3 text-right font-mono">{totalHt ? formatEuro(totalHt) : "—"}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      <div className="flex flex-col gap-3 border-t border-line bg-sunken/60 px-5 py-4 sm:flex-row sm:items-end sm:px-7">
        <div className="flex-1">
          <Label htmlFor="order-ref">
            Référence de commande <span className="ml-1 text-[12px] font-normal text-subtle">(facultatif)</span>
          </Label>
          <Input id="order-ref" value={ref} onChange={(e) => setRef(e.target.value)} maxLength={160} placeholder={autoRef || "ex. Commande stock janvier"} />
        </div>
        <Button size="lg" icon={<FileText className="size-5" />} onClick={() => setConfirm(true)} disabled={total === 0}>
          Créer le bon de commande
        </Button>
      </div>

      <Modal
        open={confirm}
        onClose={() => !saving && setConfirm(false)}
        size="sm"
        title={`Bon de commande ${nextNumber}`}
        description={`${total} barre${total > 1 ? "s" : ""} : ${lines
          .filter((l) => l.qty > 0)
          .map((l) => `${l.s.name} × ${l.qty}`)
          .join(", ")}. Les barres entreront en stock quand vous cliquerez « Réception reçue ».`}
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirm(false)} disabled={saving}>
              Annuler
            </Button>
            <Button loading={saving} onClick={validate} data-autofocus>
              Créer le bon
            </Button>
          </>
        }
      />
    </Card>
  );
}
