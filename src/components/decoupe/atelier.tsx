"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useTransition, type CSSProperties, type ReactNode } from "react";
import { toast } from "sonner";
import { Check, ChevronDown, Minus, Play, Plus, Printer, Ruler, Scissors, Search, TriangleAlert, Trash2, X } from "lucide-react";
import { applyCutPlan, declareMiscut, fetchCutStock } from "@/app/(app)/decoupe/actions";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Label, Select } from "@/components/ui/form";
import { Modal } from "@/components/ui/modal";
import { EmptyState, SectionTitle } from "@/components/ui/misc";
import { FAMILY_COOKIE, FAMILY_LABELS, formatMm, machineImage, newBarLabel, shortName } from "@/lib/decoupe/labels";
import type { CutData, CutSection } from "@/lib/decoupe/load";
import { findChute, machinePieces, optimise, remainderOf, summarise, type Piece, type StockChute } from "@/lib/decoupe/optimise";
import { cutParamsOf, groupBars, missingBruts, type Plan } from "@/lib/decoupe/plan-utils";
import { cn } from "@/lib/utils";
import { CutGuide } from "./guide";
import { BarDiagram, BarLegend, SectionVisual } from "./visuals";

type Stock = { chutes: StockChute[]; bruts: Record<string, number> };

type Family = CutSection["family"];

/**
 * Atelier d'une famille (goulottes OU profilés, jamais mélangés) : trouver une chute,
 * découpe par machine (seulement les pièces de cette famille), sur mesure, erreur de coupe.
 */
export function DecoupeAtelier({ data, family }: { data: CutData; family: Family }) {
  const router = useRouter();
  const { settings } = data;
  const sections = useMemo(() => data.sections.filter((s) => s.family === family), [data.sections, family]);
  const machines = useMemo(() => {
    const ids = new Set(sections.map((s) => s.id));
    return data.machines.map((m) => ({ ...m, pieces: m.pieces.filter((p) => ids.has(p.sectionId)) })).filter((m) => m.pieces.length > 0);
  }, [data.machines, sections]);
  const params = useMemo(() => cutParamsOf(settings, sections), [settings, sections]);
  const byId = useMemo(() => new Map(sections.map((s) => [s.id, s])), [sections]);
  const order = useMemo(() => sections.map((s) => s.id), [sections]);

  // Stock relu juste avant un calcul ; abandonné dès que la page est rechargée (nouvelles données)
  const [fresh, setFresh] = useState<{ from: CutData; stock: Stock } | null>(null);
  const propStock: Stock = useMemo(
    () => ({ chutes: data.chutes, bruts: Object.fromEntries(sections.map((s) => [s.id, s.brutQty])) }),
    [data.chutes, sections],
  );
  const stock = fresh && fresh.from === data ? fresh.stock : propStock;

  const [plan, setPlan] = useState<Plan | null>(null);
  const [guideOpen, setGuideOpen] = useState(false);

  // Retient le dernier atelier ouvert (rubrique Découpe → goulottes ou profilés)
  useEffect(() => {
    document.cookie = `${FAMILY_COOKIE}=${family}; path=/; max-age=31536000; samesite=lax`;
  }, [family]);
  const [pending, start] = useTransition();
  const planRef = useRef<HTMLDivElement>(null);

  async function reloadStock(): Promise<Stock | null> {
    const res = await fetchCutStock();
    if (!res.ok || !res.data) {
      toast.error(res.ok ? "Stock indisponible." : res.error);
      return null;
    }
    setFresh({ from: data, stock: res.data });
    return res.data;
  }

  function showPlan(pieces: Piece[], ref: string) {
    if (!pieces.length) {
      toast.error("Aucune pièce à couper.");
      return;
    }
    start(async () => {
      const s = await reloadStock();
      if (!s) return;
      const bars = optimise(pieces, s.chutes, order, params);
      setPlan({ ref, bars, kept: null });
      setTimeout(() => planRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 60);
    });
  }

  async function validatePlan(): Promise<boolean> {
    if (!plan) return false;
    const res = await applyCutPlan({
      kind: "plan",
      ref: plan.ref,
      bars: plan.bars.map((b) => ({ section_id: b.sectionId, source: b.source, chute_id: b.chuteId, pieces: b.pieces })),
    });
    if (!res.ok) {
      toast.error(res.error);
      return false;
    }
    setPlan({ ...plan, kept: res.data?.kept ?? [] });
    toast.success("Découpe validée : stock mis à jour.");
    router.refresh();
    return true;
  }

  if (sections.length === 0) {
    return (
      <EmptyState
        title={`Aucune section ${family === "goulotte" ? "de goulotte" : "de profilé"}`}
        description="Le Bureau Méthode les ajoute dans Paramètres › Découpe : sections."
      />
    );
  }

  return (
    <div className="space-y-14">
      {plan && (
        <div ref={planRef} className="scroll-mt-28">
          <PlanView
            plan={plan}
            byId={byId}
            order={order}
            kerf={settings.kerf}
            bruts={stock.bruts}
            onGuide={() => setGuideOpen(true)}
            onValidate={validatePlan}
            onClose={() => setPlan(null)}
          />
          <CutGuide
            open={guideOpen}
            onClose={() => setGuideOpen(false)}
            plan={plan}
            byId={byId}
            order={order}
            kerf={settings.kerf}
            bruts={stock.bruts}
            onValidate={validatePlan}
            onFinish={() => {
              setGuideOpen(false);
              setPlan(null);
            }}
          />
        </div>
      )}

      <div className={cn("space-y-14", plan && "no-print")}>
        <SearchCard sections={sections} chutes={stock.chutes} bruts={stock.bruts} settings={settings} reloadStock={reloadStock} />

        <section>
          <SectionTitle
            title="Découpe par machine"
            aside={<p className="text-[14px] text-subtle">Seulement les {family === "goulotte" ? "goulottes" : "profilés"} de la machine. Choisissez le nombre, puis « Découper ».</p>}
          />
          {machines.length === 0 ? (
            <p className="text-muted">Aucune machine n&apos;a de {family === "goulotte" ? "goulotte" : "profilé"} à couper.</p>
          ) : (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {machines.map((m, i) => (
                <MachineCard
                  key={m.id}
                  index={i}
                  name={m.name}
                  photo={machineImage(m)}
                  pieceCount={m.pieces.reduce((n, p) => n + p.qty, 0)}
                  sectionsLabel={[...new Set(m.pieces.map((p) => shortName(byId.get(p.sectionId)?.name ?? "")))].join(" · ")}
                  busy={pending}
                  onCut={(count) => showPlan(machinePieces([{ pieces: m.pieces, count }]), count > 1 ? `${m.name} × ${count}` : m.name)}
                />
              ))}
            </div>
          )}
        </section>

        <CustomCut sections={sections} busy={pending} onCompute={showPlan} />

        <MiscutCard sections={sections} onDone={() => router.refresh()} />
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Trouver une chute                                                   */
/* ------------------------------------------------------------------ */

type SearchResult =
  | { kind: "chute"; sectionId: string; len: number; chute: StockChute }
  | { kind: "barre"; sectionId: string; len: number; noChute: boolean }
  | { kind: "done"; sectionId: string; len: number; rest: number; keptNum: number | null; source: string };

function SearchCard({
  sections,
  chutes,
  bruts,
  settings,
  reloadStock,
}: {
  sections: CutSection[];
  chutes: StockChute[];
  bruts: Record<string, number>;
  settings: CutData["settings"];
  reloadStock: () => Promise<Stock | null>;
}) {
  const router = useRouter();
  const [sectionId, setSectionId] = useState(() => sections[0]?.id ?? "");
  const [length, setLength] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<SearchResult | null>(null);
  const [pending, start] = useTransition();
  const section = sections.find((s) => s.id === sectionId);
  const families = (["goulotte", "profile"] as const).filter((f) => sections.some((s) => s.family === f));

  function search(e?: React.FormEvent) {
    e?.preventDefault();
    setResult(null);
    const len = Math.round(Number(length));
    if (!section) return setError("Choisissez une section.");
    if (!(len > 0)) return setError("Saisissez la longueur en millimètres.");
    if (len > section.barLength) return setError(`${formatMm(len)} dépasse une barre neuve (${formatMm(section.barLength)}).`);
    setError(null);
    start(async () => {
      const s = await reloadStock();
      if (!s) return;
      const chute = findChute(s.chutes, section.id, len);
      setResult(chute ? { kind: "chute", sectionId: section.id, len, chute } : { kind: "barre", sectionId: section.id, len, noChute: true });
    });
  }

  function cut(r: Extract<SearchResult, { kind: "chute" | "barre" }>) {
    start(async () => {
      const res = await applyCutPlan({
        kind: "cut",
        bars: [{ section_id: r.sectionId, source: r.kind, chute_id: r.kind === "chute" ? r.chute.id : undefined, pieces: [r.len] }],
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      const total = r.kind === "chute" ? r.chute.length : (section?.barLength ?? settings.barLength);
      setResult({
        kind: "done",
        sectionId: r.sectionId,
        len: r.len,
        rest: remainderOf([r.len], total, settings.kerf),
        keptNum: res.data?.kept[0] ?? null,
        source: r.kind === "chute" ? `chute n° ${r.chute.num}` : newBarLabel(section?.family ?? "goulotte").toLowerCase(),
      });
      setLength("");
      router.refresh();
    });
  }

  const resultSection = result ? sections.find((s) => s.id === result.sectionId) : undefined;
  const count = section ? chutes.filter((c) => c.sectionId === section.id).length : 0;

  return (
    <section>
      <SectionTitle title="Trouver une chute" aside={<p className="text-[14px] text-subtle">Le stock de chutes est vérifié avant d&apos;entamer une barre neuve.</p>} />
      <Card className="overflow-hidden">
        <div className="grid lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
          <form onSubmit={search} className="space-y-6 p-5 sm:p-7">
            {families.map((f) => (
              <div key={f}>
                {families.length > 1 && <p className="mb-2.5 text-[12.5px] font-semibold uppercase tracking-[0.12em] text-subtle">{FAMILY_LABELS[f]}</p>}
                <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-5">
                  {sections
                    .filter((s) => s.family === f)
                    .map((s) => {
                      const on = s.id === sectionId;
                      return (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => {
                            setSectionId(s.id);
                            setResult(null);
                          }}
                          aria-pressed={on}
                          className={cn(
                            "group flex flex-col items-center gap-1.5 rounded-[14px] border px-2 pb-2.5 pt-2 transition-all",
                            on
                              ? "border-primary bg-primary/[0.06] shadow-[0_0_0_3px_color-mix(in_oklab,var(--primary)_16%,transparent)]"
                              : "border-line bg-surface hover:-translate-y-0.5 hover:border-line-strong hover:shadow-[var(--shadow-glass)]",
                          )}
                        >
                          <SectionVisual name={s.name} family={s.family} photoUrl={s.photoUrl} icon={s.icon} className="h-12 w-full" />
                          <span className={cn("font-head text-[15px] font-bold", on ? "text-brand" : "text-fg")}>{shortName(s.name)}</span>
                        </button>
                      );
                    })}
                </div>
              </div>
            ))}
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
              <div className="flex-1">
                <Label htmlFor="search-length">Longueur à couper</Label>
                <div className="relative">
                  <Input
                    id="search-length"
                    type="number"
                    inputMode="numeric"
                    min={1}
                    max={section?.barLength ?? settings.barLength}
                    value={length}
                    onChange={(e) => {
                      setLength(e.target.value);
                      setResult(null);
                    }}
                    placeholder="ex. 850"
                    aria-invalid={!!error}
                    className="h-14 pr-14 font-mono text-[22px] font-semibold"
                  />
                  <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-[15px] font-medium text-subtle">mm</span>
                </div>
              </div>
              <Button type="submit" size="lg" loading={pending && !result} icon={<Search className="size-5" />} className="h-14 px-7">
                Chercher
              </Button>
            </div>
            {error && (
              <p role="alert" className="text-[14px] font-medium text-danger">
                {error}
              </p>
            )}
            {section && (
              <p className="text-[13px] text-subtle">
                {shortName(section.name)} : {count} chute{count > 1 ? "s" : ""} en stock · {bruts[section.id] ?? 0} {section.family === "goulotte" ? "goulotte" : "barre"}
                {(bruts[section.id] ?? 0) > 1 ? "s" : ""} brute{(bruts[section.id] ?? 0) > 1 ? "s" : ""} de {formatMm(section.barLength)}
              </p>
            )}
          </form>

          <div aria-live="polite" className="border-t border-line bg-sunken/60 p-5 sm:p-7 lg:border-l lg:border-t-0">
            {!result && (
              <div className="grid h-full min-h-48 place-items-center text-center">
                <div>
                  <span className="mx-auto grid size-16 place-items-center rounded-full bg-primary/[0.08] text-brand">
                    <Ruler className="size-7" strokeWidth={1.75} />
                  </span>
                  <p className="mt-4 font-head text-[19px] font-semibold text-fg">Section + longueur</p>
                  <p className="mt-1 text-[14px] text-subtle">La réponse s&apos;affiche ici : OUI avec le numéro de la chute, ou NON (barre neuve).</p>
                </div>
              </div>
            )}
            {result && resultSection && <SearchAnswer result={result} section={resultSection} settings={settings} bruts={bruts} pending={pending} onCut={cut} onNewBar={(r) => setResult({ kind: "barre", sectionId: r.sectionId, len: r.len, noChute: false })} onCancel={() => setResult(null)} />}
          </div>
        </div>
      </Card>
    </section>
  );
}

function SearchAnswer({
  result,
  section,
  settings,
  bruts,
  pending,
  onCut,
  onNewBar,
  onCancel,
}: {
  result: SearchResult;
  section: CutSection;
  settings: CutData["settings"];
  bruts: Record<string, number>;
  pending: boolean;
  onCut: (r: Extract<SearchResult, { kind: "chute" | "barre" }>) => void;
  onNewBar: (r: SearchResult) => void;
  onCancel: () => void;
}) {
  const name = shortName(section.name);
  if (result.kind === "done") {
    return (
      <div className="animate-rise">
        <Verdict tone="success" icon={<Check />} label="Découpe enregistrée" />
        <p className="mt-3 text-[15px] text-muted">
          {formatMm(result.len)} coupés dans la {result.source} ({name}).
        </p>
        {result.keptNum ? (
          <div className="mt-5 rounded-2xl border border-success/30 bg-success/[0.07] p-5">
            <p className="text-[14px] text-muted">Reste de {formatMm(result.rest)} : écrivez ce numéro dessus et rangez-le avec les {name}</p>
            <p className="mt-1 font-head text-[44px] font-bold leading-none text-success">n° {result.keptNum}</p>
          </div>
        ) : (
          <p className="mt-5 rounded-2xl bg-surface px-5 py-4 text-[15px] text-muted ring-1 ring-line">
            {result.rest > 0 ? `Reste de ${formatMm(result.rest)} : trop court pour être gardé, à la benne.` : "Aucun reste."}
          </p>
        )}
        <Button variant="secondary" className="mt-5" onClick={onCancel}>
          Nouvelle recherche
        </Button>
      </div>
    );
  }
  const total = result.kind === "chute" ? result.chute.length : section.barLength;
  const rest = remainderOf([result.len], total, settings.kerf);
  const kept = rest > 0 && rest >= section.effectiveMinKeep;
  const noBrut = result.kind === "barre" && (bruts[section.id] ?? 0) <= 0;
  return (
    <div className="animate-rise">
      {result.kind === "chute" ? (
        <>
          <Verdict tone="success" icon={<Check />} label={<>OUI – chute <span className="rounded-lg bg-success px-2 text-white">n° {result.chute.num}</span></>} />
          <p className="mt-3 text-[15px] text-muted">
            Prendre la chute <b className="text-fg">n° {result.chute.num}</b> de <b className="font-mono text-fg">{formatMm(result.chute.length)}</b> ({name}).
          </p>
        </>
      ) : (
        <>
          <Verdict tone="warning" icon={<X />} label={result.noChute ? "NON – aucune chute assez longue" : newBarLabel(section.family)} />
          <p className="mt-3 text-[15px] text-muted">
            Prendre une <b className="text-fg">{newBarLabel(section.family).toLowerCase()}</b> de <b className="font-mono text-fg">{formatMm(section.barLength)}</b> ({name}).
          </p>
        </>
      )}
      <BarDiagram pieces={[result.len]} total={total} kerf={settings.kerf} minKeep={section.effectiveMinKeep} className="mt-4" />
      <p className="mt-2 text-[14px] text-muted">
        {rest <= 0 ? "Aucun reste." : kept ? <>Reste <b className="font-mono text-success">{formatMm(rest)}</b> → remis en stock avec un numéro</> : <>Reste <b className="font-mono">{formatMm(rest)}</b> → déchet (moins de {formatMm(section.effectiveMinKeep)})</>}
      </p>
      {noBrut && (
        <p role="alert" className="mt-4 flex gap-2 rounded-xl bg-danger/[0.08] px-4 py-3 text-[14px] font-medium text-danger">
          <TriangleAlert className="mt-0.5 size-4 shrink-0" />
          Plus de {section.family === "goulotte" ? "goulotte brute" : "barre brute"} {name} en stock : découpe impossible. Prévenez le Bureau Méthode.
        </p>
      )}
      <div className="mt-5 flex flex-wrap gap-2.5">
        <Button onClick={() => onCut(result)} loading={pending} disabled={noBrut} icon={<Scissors className="size-4" />}>
          Valider la découpe
        </Button>
        {result.kind === "chute" && (
          <Button variant="secondary" onClick={() => onNewBar(result)} disabled={pending}>
            {newBarLabel(section.family)} plutôt
          </Button>
        )}
        <Button variant="ghost" onClick={onCancel} disabled={pending}>
          Annuler
        </Button>
      </div>
    </div>
  );
}

function Verdict({ tone, icon, label }: { tone: "success" | "warning"; icon: ReactNode; label: ReactNode }) {
  return (
    <div className="flex items-center gap-3">
      <span
        className={cn(
          "grid size-11 shrink-0 place-items-center rounded-full text-white [&_svg]:size-5 [&_svg]:stroke-[2.5]",
          tone === "success" ? "bg-success shadow-[0_8px_20px_-6px_var(--success)]" : "bg-warning shadow-[0_8px_20px_-6px_var(--warning)]",
        )}
      >
        {icon}
      </span>
      <p className="font-head text-[24px] font-bold leading-tight text-fg sm:text-[27px]">{label}</p>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Découpe par machine                                                 */
/* ------------------------------------------------------------------ */

function MachineCard({
  name,
  photo,
  pieceCount,
  sectionsLabel,
  index,
  busy,
  onCut,
}: {
  name: string;
  photo: string;
  pieceCount: number;
  sectionsLabel: string;
  index: number;
  busy: boolean;
  onCut: (count: number) => void;
}) {
  const [count, setCount] = useState(1);
  return (
    <Card className="lift group animate-rise overflow-hidden" style={{ "--i": index } as CSSProperties}>
      <div className="relative grid h-48 place-items-center overflow-hidden bg-[radial-gradient(120%_90%_at_50%_100%,color-mix(in_oklab,var(--brand-sky)_18%,transparent),transparent_70%)]">
        <span className="absolute bottom-5 left-1/2 h-4 w-40 -translate-x-1/2 rounded-[50%] bg-[#05102d]/20 blur-md" aria-hidden />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={photo} alt={`Machine ${name}`} draggable={false} className="relative h-40 w-auto object-contain transition-transform duration-500 group-hover:-translate-y-1 group-hover:scale-[1.03]" />
      </div>
      <div className="border-t border-line p-5">
        <h3 className="font-head text-[26px] font-bold leading-none text-fg">{name}</h3>
        <p className="mt-1.5 text-[13.5px] text-subtle">
          {pieceCount} pièce{pieceCount > 1 ? "s" : ""} par machine{sectionsLabel ? ` · ${sectionsLabel}` : ""}
        </p>
        <div className="mt-4 flex items-center gap-3">
          <Stepper value={count} onChange={setCount} min={1} max={20} label={`Nombre de ${name}`} />
          <Button className="flex-1" onClick={() => onCut(count)} disabled={busy} icon={<Scissors className="size-4" />}>
            Découper
          </Button>
        </div>
      </div>
    </Card>
  );
}

export function Stepper({ value, onChange, min = 0, max = 99, label }: { value: number; onChange: (n: number) => void; min?: number; max?: number; label: string }) {
  return (
    <div className="inline-flex h-11 items-center rounded-full border border-line-strong bg-surface" role="group" aria-label={label}>
      <button type="button" onClick={() => onChange(Math.max(min, value - 1))} disabled={value <= min} className="grid size-11 place-items-center rounded-full text-brand transition-colors hover:bg-primary/[0.08] disabled:opacity-35" aria-label="Un de moins">
        <Minus className="size-4" strokeWidth={2.5} />
      </button>
      <output className="w-8 text-center font-mono text-[18px] font-semibold text-fg">{value}</output>
      <button type="button" onClick={() => onChange(Math.min(max, value + 1))} disabled={value >= max} className="grid size-11 place-items-center rounded-full text-brand transition-colors hover:bg-primary/[0.08] disabled:opacity-35" aria-label="Un de plus">
        <Plus className="size-4" strokeWidth={2.5} />
      </button>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Découpe sur mesure                                                  */
/* ------------------------------------------------------------------ */

type Line = { key: number; sectionId: string; length: string; qty: string };

function CustomCut({ sections, busy, onCompute }: { sections: CutSection[]; busy: boolean; onCompute: (pieces: Piece[], ref: string) => void }) {
  const first = sections[0]?.id ?? "";
  const families = (["goulotte", "profile"] as const).filter((f) => sections.some((s) => s.family === f));
  const [lines, setLines] = useState<Line[]>([{ key: 1, sectionId: first, length: "", qty: "1" }]);
  const [ref, setRef] = useState("");
  const [error, setError] = useState<string | null>(null);
  const update = (key: number, patch: Partial<Line>) => setLines((ls) => ls.map((l) => (l.key === key ? { ...l, ...patch } : l)));

  function compute(e: React.FormEvent) {
    e.preventDefault();
    const pieces: Piece[] = [];
    for (const l of lines) {
      if (!l.length) continue;
      const len = Math.round(Number(l.length));
      const qty = Math.round(Number(l.qty));
      if (!(len > 0) || !(qty > 0)) return setError("Vérifiez les longueurs et quantités (nombres positifs).");
      const barLength = sections.find((s) => s.id === l.sectionId)?.barLength ?? 0;
      if (len > barLength) return setError(`${formatMm(len)} dépasse une barre neuve (${formatMm(barLength)}).`);
      if (qty > 500) return setError("Quantité trop grande (500 maximum par ligne).");
      for (let i = 0; i < qty; i++) pieces.push({ sectionId: l.sectionId, length: len });
    }
    if (!pieces.length) return setError("Saisissez au moins une longueur.");
    setError(null);
    onCompute(pieces, ref.trim() || "Découpe sur mesure");
  }

  return (
    <section>
      <SectionTitle title="Découpe sur mesure" aside={<p className="text-[14px] text-subtle">Une ligne par longueur : section, longueur, quantité.</p>} />
      <Card>
        <form onSubmit={compute} className="p-5 sm:p-7">
          <div className="space-y-3">
            {lines.map((l, i) => (
              <div key={l.key} className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-3 sm:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_7rem_auto]">
                <div className="col-span-2 sm:col-span-1">
                  {i === 0 && <Label htmlFor={`l-s-${l.key}`}>Section</Label>}
                  <Select id={`l-s-${l.key}`} value={l.sectionId} onChange={(e) => update(l.key, { sectionId: e.target.value })} aria-label="Section">
                    {families.length > 1
                      ? families.map((f) => (
                          <optgroup key={f} label={FAMILY_LABELS[f]}>
                            {sections
                              .filter((s) => s.family === f)
                              .map((s) => (
                                <option key={s.id} value={s.id}>
                                  {shortName(s.name)}
                                </option>
                              ))}
                          </optgroup>
                        ))
                      : sections.map((s) => (
                          <option key={s.id} value={s.id}>
                            {shortName(s.name)}
                          </option>
                        ))}
                  </Select>
                </div>
                <div className="grid grid-cols-[minmax(0,1fr)_6rem] gap-3 sm:contents">
                  <div>
                    {i === 0 && <Label htmlFor={`l-l-${l.key}`}>Longueur (mm)</Label>}
                    <Input id={`l-l-${l.key}`} type="number" inputMode="numeric" min={1} value={l.length} onChange={(e) => update(l.key, { length: e.target.value })} aria-label="Longueur en mm" className="font-mono" />
                  </div>
                  <div>
                    {i === 0 && <Label htmlFor={`l-q-${l.key}`}>Quantité</Label>}
                    <Input id={`l-q-${l.key}`} type="number" inputMode="numeric" min={1} value={l.qty} onChange={(e) => update(l.key, { qty: e.target.value })} aria-label="Quantité" className="font-mono" />
                  </div>
                </div>
                <Button
                  variant="ghost"
                  className="size-12 rounded-full p-0"
                  aria-label="Supprimer la ligne"
                  disabled={lines.length === 1}
                  onClick={() => setLines((ls) => ls.filter((x) => x.key !== l.key))}
                >
                  <Trash2 className="size-4" />
                </Button>
              </div>
            ))}
          </div>
          <Button variant="ghost" className="mt-3" icon={<Plus className="size-4" />} onClick={() => setLines((ls) => [...ls, { key: Date.now(), sectionId: ls.at(-1)?.sectionId ?? first, length: "", qty: "1" }])}>
            Ajouter une ligne
          </Button>
          <div className="mt-6 flex flex-col gap-3 border-t border-line pt-6 sm:flex-row sm:items-end">
            <div className="flex-1">
              <Label htmlFor="custom-ref">
                Référence <span className="ml-1 text-[12px] font-normal text-subtle">(chantier, commande… facultatif)</span>
              </Label>
              <Input id="custom-ref" value={ref} onChange={(e) => setRef(e.target.value)} maxLength={120} />
            </div>
            <Button type="submit" size="lg" loading={busy} icon={<Scissors className="size-5" />}>
              Calculer le plan
            </Button>
          </div>
          {error && (
            <p role="alert" className="mt-3 text-[14px] font-medium text-danger">
              {error}
            </p>
          )}
        </form>
      </Card>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Erreur de coupe                                                     */
/* ------------------------------------------------------------------ */

function MiscutCard({ sections, onDone }: { sections: CutSection[]; onDone: () => void }) {
  const [open, setOpen] = useState(false);
  const [sectionId, setSectionId] = useState(sections[0]?.id ?? "");
  const [length, setLength] = useState("");
  const [pending, start] = useTransition();
  const section = sections.find((s) => s.id === sectionId);

  function save(e: React.FormEvent) {
    e.preventDefault();
    const len = Math.round(Number(length));
    start(async () => {
      const res = await declareMiscut(sectionId, len);
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      const d = res.data!;
      if (d.kept) toast.success(`Pièce ajoutée au stock de chutes : écrivez n° ${d.num} dessus.`, { duration: 10000 });
      else toast.success(`Moins de ${formatMm(d.min_keep)} : la pièce part au rebut. Erreur enregistrée.`);
      setLength("");
      setOpen(false);
      onDone();
    });
  }

  return (
    <Card className="overflow-hidden border-warning/30">
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex w-full items-center gap-4 px-5 py-4 text-left sm:px-6">
        <span className="grid size-11 shrink-0 place-items-center rounded-full bg-warning/[0.14] font-head text-[22px] font-bold text-warning">!</span>
        <span className="min-w-0 flex-1">
          <span className="block font-head text-[19px] font-bold text-fg">Erreur de coupe ?</span>
          <span className="block text-[14px] text-subtle">Déclarez la pièce ratée : rebut si elle est trop courte, sinon elle rejoint le stock de chutes.</span>
        </span>
        <ChevronDown className={cn("size-5 text-subtle transition-transform", open && "rotate-180")} />
      </button>
      {open && (
        <form onSubmit={save} className="grid gap-4 border-t border-line px-5 py-5 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-end sm:px-6">
          <div>
            <Label htmlFor="mc-section">Section</Label>
            <Select id="mc-section" value={sectionId} onChange={(e) => setSectionId(e.target.value)}>
              {sections.map((s) => (
                <option key={s.id} value={s.id}>
                  {shortName(s.name)}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label htmlFor="mc-length">Longueur réellement coupée (mm)</Label>
            <Input id="mc-length" type="number" inputMode="numeric" min={1} value={length} onChange={(e) => setLength(e.target.value)} className="font-mono" required />
          </div>
          <Button type="submit" loading={pending}>
            Enregistrer
          </Button>
          {section && (
            <p className="text-[13px] text-subtle sm:col-span-3">
              Chute mini {shortName(section.name)} : {formatMm(section.effectiveMinKeep)}. Refaites ensuite la pièce par une recherche normale.
            </p>
          )}
        </form>
      )}
    </Card>
  );
}

/* ------------------------------------------------------------------ */
/* Plan de découpe                                                     */
/* ------------------------------------------------------------------ */

function PlanView({
  plan,
  byId,
  order,
  kerf,
  bruts,
  onGuide,
  onValidate,
  onClose,
}: {
  plan: Plan;
  byId: Map<string, CutSection>;
  order: string[];
  kerf: number;
  bruts: Record<string, number>;
  onGuide: () => void;
  onValidate: () => Promise<boolean>;
  onClose: () => void;
}) {
  const [confirm, setConfirm] = useState(false);
  const [pending, start] = useTransition();
  const minKeep = (id: string) => byId.get(id)?.effectiveMinKeep ?? 0;
  const sum = summarise(plan.bars, kerf, minKeep);
  const missing = missingBruts(plan.bars, bruts);
  const applied = plan.kept !== null;
  const groups = groupBars(plan.bars, order);
  const keptList = applied ? plan.bars.map((b, i) => ({ b, num: plan.kept![i] })).filter((x) => x.num) : [];

  const stats = [
    { label: "pièces à couper", value: sum.pieces },
    { label: "chutes du stock", value: sum.used },
    { label: "barres neuves", value: sum.newBars },
    { label: "restes gardés", value: sum.kept },
    { label: "mm de déchet", value: sum.scrap },
  ];

  return (
    <section className="print-area">
      <SectionTitle
        title="Plan de découpe"
        aside={
          <p className="font-head text-[18px] font-semibold text-brand">
            {plan.ref} <span className="ml-2 text-[14px] font-normal text-subtle">{new Date().toLocaleDateString("fr-FR")}</span>
          </p>
        }
      />
      <Card strong className="overflow-hidden">
        <div className="grid grid-cols-2 gap-px bg-line sm:grid-cols-5">
          {stats.map((s, i) => (
            <div key={s.label} className={cn("bg-surface px-5 py-4", i === 4 && "col-span-2 sm:col-span-1")}>
              <p className="font-mono text-[30px] font-semibold leading-none text-brand">{s.value.toLocaleString("fr-FR")}</p>
              <p className="mt-1.5 text-[13px] text-subtle">{s.label}</p>
            </div>
          ))}
        </div>

        <div className="space-y-8 p-5 sm:p-7">
          {applied && (
            <div className="rounded-2xl border border-success/30 bg-success/[0.07] p-5">
              <p className="flex items-center gap-2 font-head text-[20px] font-bold text-success">
                <Check className="size-5" strokeWidth={2.5} /> Stock à jour
              </p>
              {keptList.length ? (
                <>
                  <p className="mt-1 text-[14.5px] text-muted">Écrivez le numéro sur chaque chute gardée :</p>
                  <ul className="mt-3 flex flex-wrap gap-2">
                    {keptList.map(({ b, num }) => (
                      <li key={num} className="rounded-xl bg-surface px-3 py-2 text-[14px] ring-1 ring-line">
                        <b className="font-mono text-success">n° {num}</b> · {byId.get(b.sectionId)?.name ?? ""} · <span className="font-mono">{formatMm(remainderOf(b.pieces, b.length, kerf))}</span>
                      </li>
                    ))}
                  </ul>
                </>
              ) : (
                <p className="mt-1 text-[14.5px] text-muted">Aucun reste à garder : tous les restes partent au déchet.</p>
              )}
            </div>
          )}

          {!applied && missing.length > 0 && (
            <p role="alert" className="flex gap-2.5 rounded-xl bg-danger/[0.08] px-4 py-3 text-[14.5px] text-danger">
              <TriangleAlert className="mt-0.5 size-5 shrink-0" />
              <span>
                <b>Barres brutes insuffisantes :</b>{" "}
                {missing.map((m) => `${byId.get(m.sectionId)?.name ?? ""} : ${m.need} nécessaire(s), ${m.stock} en stock`).join(" · ")}. Le plan peut être consulté, mais la découpe ne pourra être validée qu&apos;une fois les barres ajoutées au stock (Bureau Méthode).
              </span>
            </p>
          )}

          {groups.map((g) => {
            const s = byId.get(g.sectionId);
            if (!s) return null;
            const nb = g.items.filter((x) => x.b.source === "barre").length;
            return (
              <div key={g.sectionId}>
                <div className="mb-3 flex items-center gap-3">
                  <SectionVisual name={s.name} family={s.family} photoUrl={s.photoUrl} icon={s.icon} className="h-10 w-14" />
                  <h3 className="font-head text-[21px] font-bold text-fg">{shortName(s.name)}</h3>
                  <span className="text-[13.5px] text-subtle">
                    {g.items.length} barre{g.items.length > 1 ? "s" : ""}
                    {nb ? ` dont ${nb} neuve${nb > 1 ? "s" : ""}` : ""}
                  </span>
                </div>
                <ol className="space-y-4">
                  {g.items.map(({ b, i }, k) => {
                    const rest = remainderOf(b.pieces, b.length, kerf);
                    const keep = rest > 0 && rest >= s.effectiveMinKeep;
                    const num = plan.kept?.[i] ?? null;
                    return (
                      <li key={i} className="grid gap-2 sm:grid-cols-[13rem_minmax(0,1fr)] sm:items-center sm:gap-5">
                        <div className="flex items-center gap-2.5">
                          <span className="grid size-7 shrink-0 place-items-center rounded-full bg-sunken font-mono text-[13px] font-semibold text-muted">{k + 1}</span>
                          <span className="text-[14.5px] text-fg">
                            {b.source === "chute" ? (
                              <>
                                Chute <b className="rounded-md bg-primary/[0.1] px-1.5 font-mono text-brand">n° {b.num}</b>
                              </>
                            ) : (
                              <b>{newBarLabel(s.family)}</b>
                            )}
                            <span className="ml-1.5 font-mono text-[13px] text-subtle">{b.length}</span>
                          </span>
                        </div>
                        <div>
                          <BarDiagram pieces={b.pieces} total={b.length} kerf={kerf} minKeep={s.effectiveMinKeep} />
                          <p className="mt-1.5 flex flex-wrap justify-between gap-x-4 text-[13px] text-subtle">
                            <span className="font-mono">Coupes : {b.pieces.join(" · ")}</span>
                            <span>
                              {rest <= 0 ? "aucun reste" : keep ? <span className="text-success">reste {rest} mm → stock{num ? <b> (n° {num})</b> : ""}</span> : `reste ${rest} mm → déchet`}
                            </span>
                          </p>
                        </div>
                      </li>
                    );
                  })}
                </ol>
              </div>
            );
          })}
          <BarLegend />
        </div>

        <div className="no-print flex flex-wrap items-center gap-2.5 border-t border-line bg-sunken/60 px-5 py-4 sm:px-7">
          {!applied ? (
            <>
              <Button size="lg" icon={<Play className="size-5" />} onClick={onGuide}>
                Découpe guidée
              </Button>
              <Button variant="secondary" size="lg" icon={<Check className="size-5" />} onClick={() => setConfirm(true)} disabled={missing.length > 0}>
                Valider la découpe
              </Button>
              <Button variant="ghost" icon={<Printer className="size-4" />} onClick={() => window.print()}>
                Imprimer / PDF
              </Button>
              <Button variant="ghost" className="ml-auto" onClick={onClose}>
                Annuler le plan
              </Button>
            </>
          ) : (
            <>
              <Button size="lg" onClick={onClose}>
                Terminer
              </Button>
              <Button variant="ghost" icon={<Printer className="size-4" />} onClick={() => window.print()}>
                Imprimer / PDF
              </Button>
            </>
          )}
        </div>
      </Card>

      <Modal
        open={confirm}
        onClose={() => !pending && setConfirm(false)}
        title="Tout est coupé ?"
        description="Le stock sera mis à jour : chutes utilisées retirées, barres neuves déduites, restes numérotés."
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirm(false)} disabled={pending}>
              Pas encore
            </Button>
            <Button
              loading={pending}
              data-autofocus
              onClick={() =>
                start(async () => {
                  if (await onValidate()) setConfirm(false);
                })
              }
            >
              Oui, valider
            </Button>
          </>
        }
      />
    </section>
  );
}
