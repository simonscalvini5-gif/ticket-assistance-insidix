"use client";

import { useMemo, useState } from "react";
import { AlertTriangle, History, Scissors, Undo2, Wrench } from "lucide-react";
import { undoLastCut } from "@/app/(app)/decoupe/methode/actions";
import { Card } from "@/components/ui/card";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { EmptyState, SectionTitle } from "@/components/ui/misc";
import { formatMm, newBarLabel, shortName } from "@/lib/decoupe/labels";
import { cn } from "@/lib/utils";

export type HistoryLine = {
  section: string;
  family: "profile" | "goulotte";
  cuts: number[];
  source: "chute" | "barre" | "erreur";
  sourceLength: number | null;
  sourceNum: number | null;
  remainder: number;
  kept: boolean;
  keptNum: number | null;
};

export type HistoryOp = {
  id: string;
  kind: "cut" | "plan" | "miscut";
  ref: string | null;
  createdAt: string;
  by: string | null;
  cancelledAt: string | null;
  cancelledBy: string | null;
  lines: HistoryLine[];
};

const KIND = {
  cut: { label: "Découpe", icon: Scissors },
  plan: { label: "Plan de découpe", icon: Wrench },
  miscut: { label: "Erreur de coupe", icon: AlertTriangle },
} as const;

const when = (d: string) => new Date(d).toLocaleString("fr-FR", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

function describe(op: HistoryOp) {
  const fromChutes = op.lines.filter((l) => l.source === "chute").length;
  const fromBars = op.lines.filter((l) => l.source === "barre").length;
  const kept = op.lines.filter((l) => l.keptNum != null).map((l) => `n° ${l.keptNum}`);
  const parts: string[] = [];
  if (fromChutes) parts.push(`${fromChutes} chute${fromChutes > 1 ? "s" : ""} remise${fromChutes > 1 ? "s" : ""} en stock`);
  if (fromBars) parts.push(`${fromBars} barre${fromBars > 1 ? "s" : ""} neuve${fromBars > 1 ? "s" : ""} remise${fromBars > 1 ? "s" : ""} en stock`);
  if (kept.length) parts.push(`chute${kept.length > 1 ? "s" : ""} ${kept.join(", ")} retirée${kept.length > 1 ? "s" : ""} du stock`);
  return parts.join(" · ") || "Rien à remettre en stock.";
}

export function HistoryList({ ops, lastActiveId, limit }: { ops: HistoryOp[]; lastActiveId: string | null; limit: number }) {
  const sections = useMemo(() => [...new Set(ops.flatMap((o) => o.lines.map((l) => l.section)))].sort(), [ops]);
  const [filter, setFilter] = useState("");
  const last = ops.find((o) => o.id === lastActiveId);
  const shown = filter ? ops.filter((o) => o.lines.some((l) => l.section === filter)) : ops;

  return (
    <div className="space-y-12">
      <section>
        <SectionTitle title="Annuler la dernière découpe" />
        <Card className="p-5 sm:p-6">
          {last ? (
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
              <div className="flex-1">
                <p className="font-head text-[18px] font-bold">
                  {KIND[last.kind].label}
                  {last.ref ? ` · ${last.ref}` : ""}
                  <span className="ml-2 text-[14px] font-normal text-subtle">
                    {when(last.createdAt)}
                    {last.by ? ` · ${last.by}` : ""}
                  </span>
                </p>
                <p className="mt-1 text-[14px] text-muted">En annulant : {describe(last)}.</p>
              </div>
              <ConfirmButton
                variant="secondary"
                icon={<Undo2 className="size-4" />}
                title="Annuler cette découpe ?"
                description={
                  <>
                    {describe(last)}.<br />
                    Les chutes gardées doivent encore être en stock : si l&apos;une a déjà été utilisée, l&apos;annulation est refusée.
                  </>
                }
                confirmLabel="Annuler la découpe"
                onConfirm={() => undoLastCut(last.id)}
              >
                Annuler cette découpe
              </ConfirmButton>
            </div>
          ) : (
            <p className="text-[14px] text-subtle">Aucune découpe à annuler.</p>
          )}
        </Card>
      </section>

      <section>
        <SectionTitle
          title="Historique des découpes"
          aside={
            sections.length > 1 && (
              <label className="flex items-center gap-2 text-[14px] text-subtle">
                Section
                <select value={filter} onChange={(e) => setFilter(e.target.value)} className="h-10 rounded-xl border border-line bg-surface px-3 text-[14px] text-fg">
                  <option value="">Toutes</option>
                  {sections.map((s) => (
                    <option key={s} value={s}>
                      {shortName(s)}
                    </option>
                  ))}
                </select>
              </label>
            )
          }
        />
        {shown.length === 0 ? (
          <EmptyState icon={<History />} title="Aucune découpe enregistrée" description="Les découpes validées dans l'atelier apparaîtront ici." />
        ) : (
          <div className="space-y-3">
            {shown.map((op) => {
              const K = KIND[op.kind];
              return (
                <Card key={op.id} className={cn("overflow-hidden", op.cancelledAt && "opacity-60")}>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-line bg-sunken/50 px-5 py-3">
                    <K.icon className={cn("size-4", op.kind === "miscut" ? "text-warning" : "text-brand")} />
                    <b className={cn("font-head text-[16px]", op.cancelledAt && "line-through")}>
                      {K.label}
                      {op.ref ? ` · ${op.ref}` : ""}
                    </b>
                    <span className="text-[13px] text-subtle">
                      {when(op.createdAt)}
                      {op.by ? ` · ${op.by}` : ""}
                    </span>
                    {op.cancelledAt && (
                      <span className="ml-auto rounded-full bg-danger/10 px-2.5 py-0.5 text-[12px] font-semibold text-danger">
                        Annulée{op.cancelledBy ? ` par ${op.cancelledBy}` : ""}
                      </span>
                    )}
                  </div>
                  <ul className="divide-y divide-line">
                    {op.lines.map((l, i) => (
                      <li key={i} className="grid gap-x-4 gap-y-1 px-5 py-2.5 text-[14px] sm:grid-cols-[6.5rem_minmax(0,1.3fr)_minmax(0,1fr)_minmax(0,1fr)] sm:items-center">
                        <b className="font-head text-[15px]">{shortName(l.section)}</b>
                        <span className="font-mono text-fg">
                          {l.source === "erreur" ? <span className="text-warning">pièce ratée {formatMm(l.cuts[0] ?? 0)}</span> : l.cuts.map((c) => formatMm(c)).join(" + ")}
                        </span>
                        <span className="text-muted">
                          {l.source === "chute" ? (
                            <>
                              chute <b className="font-mono text-brand">n° {l.sourceNum}</b> · {formatMm(l.sourceLength ?? 0)}
                            </>
                          ) : l.source === "barre" ? (
                            newBarLabel(l.family).toLowerCase()
                          ) : (
                            "erreur déclarée"
                          )}
                        </span>
                        <span className={l.keptNum != null ? "text-success" : "text-subtle"}>
                          {l.keptNum != null ? (
                            <>
                              reste {formatMm(l.remainder)} → gardée <b className="font-mono">n° {l.keptNum}</b>
                            </>
                          ) : l.remainder > 0 ? (
                            `reste ${formatMm(l.remainder)} → jeté`
                          ) : (
                            "aucun reste"
                          )}
                        </span>
                      </li>
                    ))}
                  </ul>
                </Card>
              );
            })}
            {ops.length >= limit && <p className="text-center text-[13px] text-subtle">Les {limit} dernières opérations sont affichées.</p>}
          </div>
        )}
      </section>
    </div>
  );
}
