"use client";

import { useMemo, useState, useTransition } from "react";
import { ArrowLeft, ArrowRight, Check, PackageOpen, Recycle, Scissors, Tag, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { formatMm, newBarLabel, shortName } from "@/lib/decoupe/labels";
import type { CutSection } from "@/lib/decoupe/load";
import { remainderOf, usedLength } from "@/lib/decoupe/optimise";
import { cn } from "@/lib/utils";
import { groupBars, missingBruts, type Plan } from "@/lib/decoupe/plan-utils";
import { BarDiagram, SectionVisual } from "./visuals";

type Step =
  | { type: "prep" }
  | { type: "take"; bi: number; n: number; total: number }
  | { type: "cut"; bi: number; n: number; total: number; j: number }
  | { type: "rest"; bi: number; n: number; total: number }
  | { type: "validate" }
  | { type: "mark" }
  | { type: "done" };

/** Découpe guidée : ce qu'il faut prendre, couper, ranger ou jeter, de la première à la dernière barre. */
export function CutGuide({
  open,
  onClose,
  plan,
  byId,
  order,
  kerf,
  bruts,
  onValidate,
  onFinish,
}: {
  open: boolean;
  onClose: () => void;
  plan: Plan;
  byId: Map<string, CutSection>;
  order: string[];
  kerf: number;
  bruts: Record<string, number>;
  onValidate: () => Promise<boolean>;
  onFinish: () => void;
}) {
  const [k, setK] = useState(0);
  const [pending, start] = useTransition();
  const applied = plan.kept !== null;
  const minKeep = (id: string) => byId.get(id)?.effectiveMinKeep ?? 0;
  const isKept = (bi: number) => {
    const b = plan.bars[bi];
    const r = remainderOf(b.pieces, b.length, kerf);
    return r > 0 && r >= minKeep(b.sectionId);
  };
  const missing = missingBruts(plan.bars, bruts);
  const nPieces = plan.bars.reduce((t, b) => t + b.pieces.length, 0);

  const steps = useMemo<Step[]>(() => {
    const orderBars = groupBars(plan.bars, order).flatMap((g) => g.items.map((x) => x.i));
    const out: Step[] = [{ type: "prep" }];
    orderBars.forEach((bi, n) => {
      const b = plan.bars[bi];
      const o = { bi, n, total: orderBars.length };
      out.push({ type: "take", ...o });
      b.pieces.forEach((_, j) => out.push({ type: "cut", j, ...o }));
      if (remainderOf(b.pieces, b.length, kerf) > 0) out.push({ type: "rest", ...o });
    });
    out.push({ type: "validate" });
    const anyKept = plan.bars.some((b) => {
      const r = remainderOf(b.pieces, b.length, kerf);
      return r > 0 && r >= (byId.get(b.sectionId)?.effectiveMinKeep ?? 0);
    });
    if (anyKept) out.push({ type: "mark" });
    out.push({ type: "done" });
    return out;
  }, [plan.bars, order, kerf, byId]);

  const idx = Math.min(k, steps.length - 1);
  const step = steps[idx];
  const progress = ((idx + 1) / steps.length) * 100;

  function next() {
    if (step.type === "validate" && !applied) {
      start(async () => {
        if (await onValidate()) setK(idx + 1);
      });
      return;
    }
    if (idx === steps.length - 1) {
      setK(0);
      onFinish();
      return;
    }
    setK(idx + 1);
  }

  let nextLabel = "Suivant";
  let nextDisabled = false;
  if (step.type === "prep") {
    nextLabel = "Commencer";
    nextDisabled = missing.length > 0;
  }
  if (step.type === "validate" && !applied) {
    nextLabel = "Valider : tout est coupé";
    nextDisabled = missing.length > 0;
  }
  if (idx === steps.length - 1) nextLabel = "Terminer";

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="xl"
      title={
        <span className="flex items-center gap-3">
          {plan.ref}
          <span className="font-mono text-[14px] font-normal text-subtle">
            étape {idx + 1} / {steps.length}
          </span>
        </span>
      }
      description="Fermer ne perd rien : la découpe reste affichée sur la page."
      footer={
        <>
          <Button variant="ghost" icon={<ArrowLeft className="size-4" />} onClick={() => setK(Math.max(0, idx - 1))} disabled={idx === 0 || pending} className="mr-auto">
            Précédent
          </Button>
          <Button size="lg" onClick={next} loading={pending} disabled={nextDisabled} data-autofocus>
            {nextLabel}
            {!nextDisabled && idx < steps.length - 1 && step.type !== "validate" && <ArrowRight className="ml-2 size-5" />}
          </Button>
        </>
      }
    >
      <div className="-mx-6 -mt-5 mb-6 h-1.5 bg-sunken">
        <div className="h-full rounded-r-full bg-[linear-gradient(90deg,var(--primary),var(--brand-sky))] transition-[width] duration-300" style={{ width: `${progress}%` }} />
      </div>
      <div key={idx} className="animate-rise min-h-[300px]">
        <StepPanel step={step} plan={plan} byId={byId} order={order} kerf={kerf} isKept={isKept} missing={missing} applied={applied} nPieces={nPieces} />
      </div>
    </Modal>
  );
}

function Kicker({ icon, children, tone = "brand" }: { icon: React.ReactNode; children: React.ReactNode; tone?: "brand" | "success" | "muted" | "warning" }) {
  return (
    <p
      className={cn(
        "inline-flex items-center gap-2 rounded-full px-3 py-1 text-[13px] font-semibold uppercase tracking-[0.12em] [&_svg]:size-4",
        tone === "brand" && "bg-primary/[0.08] text-brand",
        tone === "success" && "bg-success/[0.1] text-success",
        tone === "muted" && "bg-sunken text-muted",
        tone === "warning" && "bg-warning/[0.12] text-warning",
      )}
    >
      {icon}
      {children}
    </p>
  );
}

function Big({ value, className }: { value: number; className?: string }) {
  return (
    <p className={cn("mt-4 font-mono text-[72px] font-semibold leading-none text-fg sm:text-[96px]", className)}>
      {value.toLocaleString("fr-FR")}
      <small className="ml-2 text-[0.3em] font-medium text-subtle">mm</small>
    </p>
  );
}

function PieceTrack({ pieces, j, mode, rest, kept }: { pieces: number[]; j: number; mode: "take" | "cut" | "rest"; rest: number; kept: boolean }) {
  return (
    <ul className="mt-6 flex flex-wrap gap-2 font-mono text-[15px]">
      {pieces.map((len, i) => {
        const done = mode === "rest" || (mode === "cut" && i < j);
        const cur = mode === "cut" && i === j;
        return (
          <li
            key={i}
            className={cn(
              "inline-flex items-center gap-2 rounded-full px-3 py-1.5 ring-1",
              done && "bg-success/[0.08] text-success ring-success/30",
              cur && "bg-accent text-[#1f2a44] ring-accent",
              !done && !cur && "bg-surface text-muted ring-line",
            )}
          >
            <span className="text-[12px] opacity-70">{done ? "✓" : i + 1}</span>
            {len}
          </li>
        );
      })}
      {rest > 0 && (
        <li className={cn("inline-flex items-center gap-2 rounded-full px-3 py-1.5 ring-1", mode === "rest" ? "ring-2" : "", kept ? "bg-success/[0.08] text-success ring-success/30" : "bg-sunken text-subtle ring-line")}>
          <span className="text-[12px]">{kept ? "↺" : "✕"}</span>
          {rest}
        </li>
      )}
    </ul>
  );
}

function StepPanel({
  step,
  plan,
  byId,
  order,
  kerf,
  isKept,
  missing,
  applied,
  nPieces,
}: {
  step: Step;
  plan: Plan;
  byId: Map<string, CutSection>;
  order: string[];
  kerf: number;
  isKept: (bi: number) => boolean;
  missing: { sectionId: string; need: number; stock: number }[];
  applied: boolean;
  nPieces: number;
}) {
  if (step.type === "prep") {
    return (
      <div>
        <Kicker icon={<PackageOpen />}>Préparer</Kicker>
        <h3 className="mt-3 font-head text-[32px] font-bold text-fg">Matière à sortir</h3>
        <p className="text-[15px] text-muted">
          {nPieces} pièce{nPieces > 1 ? "s" : ""} à couper.
        </p>
        <ul className="mt-5 space-y-2.5">
          {groupBars(plan.bars, order).map((g) => {
            const s = byId.get(g.sectionId)!;
            const nb = g.items.filter((x) => x.b.source === "barre").length;
            const ch = g.items.filter((x) => x.b.source === "chute");
            const miss = missing.find((m) => m.sectionId === g.sectionId);
            return (
              <li key={g.sectionId} className={cn("flex items-center gap-4 rounded-2xl bg-sunken/70 px-4 py-3 ring-1 ring-line", miss && "ring-danger/40")}>
                <SectionVisual name={s.name} family={s.family} photoUrl={s.photoUrl} icon={s.icon} className="h-12 w-16 shrink-0" />
                <b className="w-16 shrink-0 font-head text-[20px] text-fg">{shortName(s.name)}</b>
                <span className="flex flex-wrap gap-x-3 gap-y-1 text-[14.5px] text-muted">
                  {nb > 0 && (
                    <span>
                      <b className="text-fg">{nb}</b> {newBarLabel(s.family).toLowerCase()}
                      {nb > 1 ? "s" : ""}
                    </span>
                  )}
                  {ch.map(({ b }) => (
                    <span key={b.chuteId}>
                      <b className="rounded-md bg-primary/[0.1] px-1.5 font-mono text-brand">n° {b.num}</b> <span className="font-mono">{b.length} mm</span>
                    </span>
                  ))}
                  {miss && <em className="font-medium not-italic text-danger">manque {miss.need - miss.stock}</em>}
                </span>
              </li>
            );
          })}
        </ul>
        {missing.length > 0 && <p className="mt-4 font-medium text-danger">Barres brutes insuffisantes : prévenez le Bureau Méthode.</p>}
      </div>
    );
  }

  if (step.type === "validate") {
    return (
      <div className="grid min-h-[300px] place-items-center text-center">
        <div>
          <span className={cn("mx-auto grid size-20 place-items-center rounded-full", applied ? "bg-success text-white" : "bg-primary/[0.08] text-brand")}>
            <Check className="size-10" strokeWidth={2.25} />
          </span>
          <h3 className="mt-5 font-head text-[32px] font-bold text-fg">{applied ? "Stock à jour" : "Tout est coupé ?"}</h3>
          <p className="mt-1 text-[15.5px] text-muted">{applied ? "La découpe est enregistrée." : "En validant, le stock est mis à jour et les restes reçoivent leur numéro."}</p>
          {!applied && missing.length > 0 && <p className="mt-3 font-medium text-danger">Barres brutes insuffisantes : validation impossible.</p>}
        </div>
      </div>
    );
  }

  if (step.type === "mark") {
    const list = groupBars(plan.bars, order)
      .flatMap((g) => g.items)
      .filter((x) => isKept(x.i));
    return (
      <div>
        <Kicker icon={<Tag />} tone="success">
          Numéroter
        </Kicker>
        <h3 className="mt-3 font-head text-[32px] font-bold text-fg">Écrivez le numéro sur chaque chute</h3>
        <ul className="mt-5 grid gap-3 sm:grid-cols-2">
          {list.map(({ b, i }) => (
            <li key={i} className="flex items-center gap-4 rounded-2xl bg-success/[0.07] px-4 py-3 ring-1 ring-success/25">
              <b className="font-head text-[30px] leading-none text-success">n° {plan.kept?.[i] ?? "?"}</b>
              <span className="text-[14.5px] text-muted">
                {byId.get(b.sectionId)?.name ?? ""} · <span className="font-mono">{formatMm(remainderOf(b.pieces, b.length, kerf))}</span>
              </span>
            </li>
          ))}
        </ul>
      </div>
    );
  }

  if (step.type === "done") {
    return (
      <div className="grid min-h-[300px] place-items-center text-center">
        <div>
          <span className="mx-auto grid size-20 place-items-center rounded-full bg-success text-white shadow-[0_12px_30px_-8px_var(--success)]">
            <Check className="size-10" strokeWidth={2.5} />
          </span>
          <h3 className="mt-5 font-head text-[34px] font-bold text-fg">Découpe terminée</h3>
          <p className="mt-1 text-[15.5px] text-muted">
            {nPieces} pièce{nPieces > 1 ? "s" : ""} · {plan.ref} · stock à jour.
          </p>
        </div>
      </div>
    );
  }

  const b = plan.bars[step.bi];
  const s = byId.get(b.sectionId)!;
  const rest = remainderOf(b.pieces, b.length, kerf);
  const kept = isKept(step.bi);
  const head = (
    <p className="mb-3 text-[13.5px] text-subtle">
      Barre {step.n + 1} / {step.total} · {shortName(s.name)}
    </p>
  );

  if (step.type === "take") {
    return (
      <div className="grid gap-6 sm:grid-cols-[minmax(0,1fr)_12rem] sm:items-center">
        <div>
          {head}
          <Kicker icon={<PackageOpen />}>Prendre</Kicker>
          <h3 className="mt-4 font-head text-[40px] font-bold leading-tight text-fg sm:text-[48px]">
            {b.source === "chute" ? (
              <>
                Chute <span className="rounded-xl bg-primary px-3 text-white">n° {b.num}</span>
              </>
            ) : (
              newBarLabel(s.family)
            )}
          </h3>
          <p className="mt-2 text-[16px] text-muted">
            <span className="font-mono font-semibold text-fg">{formatMm(b.length)}</span> · {s.name} · {b.source === "chute" ? "stock de chutes" : "barres brutes"}
          </p>
          <BarDiagram pieces={b.pieces} total={b.length} kerf={kerf} minKeep={s.effectiveMinKeep} className="mt-6 h-11" />
          <PieceTrack pieces={b.pieces} j={-1} mode="take" rest={rest} kept={kept} />
        </div>
        <SectionVisual name={s.name} family={s.family} photoUrl={s.photoUrl} icon={s.icon} className="mx-auto hidden h-36 w-full sm:block" />
      </div>
    );
  }

  if (step.type === "cut") {
    const len = b.pieces[step.j];
    const exact = b.length - usedLength(b.pieces.slice(0, step.j), b.length, kerf) === len;
    return (
      <div>
        {head}
        <Kicker icon={<Scissors />} tone="warning">
          Couper · pièce {step.j + 1} / {b.pieces.length}
        </Kicker>
        <Big value={len} />
        <p className="mt-3 text-[16px] text-muted">{exact ? "Pas de coupe : le morceau restant est la pièce." : "Mesurez depuis le bout, puis coupez."}</p>
        <BarDiagram pieces={b.pieces} total={b.length} kerf={kerf} minKeep={s.effectiveMinKeep} highlight={step.j} doneCount={step.j} className="mt-6 h-11" />
        <PieceTrack pieces={b.pieces} j={step.j} mode="cut" rest={rest} kept={kept} />
      </div>
    );
  }

  return (
    <div>
      {head}
      {kept ? (
        <Kicker icon={<Recycle />} tone="success">
          Garder
        </Kicker>
      ) : (
        <Kicker icon={<Trash2 />} tone="muted">
          Jeter
        </Kicker>
      )}
      <Big value={rest} className={kept ? "text-success" : "text-subtle"} />
      <p className="mt-3 text-[16px] text-muted">
        {kept
          ? plan.kept?.[step.bi]
            ? `Écrivez n° ${plan.kept[step.bi]} dessus, rangez avec les ${s.name}.`
            : "Mettez la chute de côté : son numéro arrive à la fin."
          : "Trop court pour être gardé : à la benne."}
      </p>
      <BarDiagram pieces={b.pieces} total={b.length} kerf={kerf} minKeep={s.effectiveMinKeep} highlight="rest" doneCount={b.pieces.length} className="mt-6 h-11" />
      <PieceTrack pieces={b.pieces} j={-1} mode="rest" rest={rest} kept={kept} />
    </div>
  );
}
