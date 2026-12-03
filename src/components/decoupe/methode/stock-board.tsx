"use client";

import { useState, useTransition, type CSSProperties } from "react";
import { toast } from "sonner";
import { Minus, Plus, Trash2 } from "lucide-react";
import { addChutes, adjustBruts, removeChute } from "@/app/(app)/decoupe/(gestion)/actions";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { Input, Label, Select, Textarea } from "@/components/ui/form";
import { SectionTitle } from "@/components/ui/misc";
import { FAMILY_LABELS, formatMm, shortName } from "@/lib/decoupe/labels";
import type { CutChute, CutSection } from "@/lib/decoupe/load";
import { cn } from "@/lib/utils";
import { SectionVisual } from "../visuals";

type Move = { id: string; sectionId: string; delta: number; reason: string; createdAt: string; by: string | null };

const REASONS = ["Casse / défaut", "Erreur de saisie", "Inventaire", "Autre"];
const fmt = (d: string) => new Date(d).toLocaleString("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

export function StockBoard({ sections, chutes, pending, moves }: { sections: CutSection[]; chutes: CutChute[]; pending: Record<string, number>; moves: Move[] }) {
  const name = (id: string) => sections.find((s) => s.id === id)?.name ?? "?";
  return (
    <div className="space-y-14">
      <Bruts sections={sections} pending={pending} />
      <Chutes sections={sections} chutes={chutes} />
      <section>
        <SectionTitle title="Derniers mouvements de barres" />
        <Card className="overflow-hidden">
          {moves.length === 0 ? (
            <p className="px-6 py-5 text-[14px] text-subtle">Aucun mouvement pour l&apos;instant.</p>
          ) : (
            <div className="scroll-thin overflow-x-auto">
              <table className="w-full min-w-[560px] text-[14px]">
                <tbody>
                  {moves.map((m) => (
                    <tr key={m.id} className="border-t border-line first:border-t-0">
                      <td className="px-5 py-2.5 text-subtle">{fmt(m.createdAt)}</td>
                      <td className="px-3 py-2.5 font-head font-bold">{name(m.sectionId)}</td>
                      <td className={cn("px-3 py-2.5 text-right font-mono font-semibold", m.delta > 0 ? "text-success" : "text-danger")}>
                        {m.delta > 0 ? `+${m.delta}` : m.delta}
                      </td>
                      <td className="px-3 py-2.5 text-muted">{m.reason}</td>
                      <td className="px-5 py-2.5 text-right text-subtle">{m.by}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </section>
    </div>
  );
}

function Bruts({ sections, pending }: { sections: CutSection[]; pending: Record<string, number> }) {
  const [sectionId, setSectionId] = useState(sections[0]?.id ?? "");
  const [qty, setQty] = useState("1");
  const [removing, setRemoving] = useState(false);
  const [reason, setReason] = useState("");
  const [busy, start] = useTransition();
  const total = sections.reduce((s, x) => s + x.brutQty, 0);

  function submit(sign: 1 | -1) {
    const n = Math.round(Number(qty));
    if (!(n > 0)) return void toast.error("Saisissez un nombre de barres.");
    start(async () => {
      const why = reason.trim();
      const res = await adjustBruts({ sectionId, delta: sign * n, reason: sign > 0 ? "Ajout manuel" : `Retrait manuel${why ? ` – ${why}` : ""}` });
      if (res.ok) {
        toast.success(res.message);
        setRemoving(false);
        setReason("");
      } else toast.error(res.error);
    });
  }

  return (
    <section>
      <SectionTitle title="Barres brutes" aside={<p className="text-[14px] text-subtle">{total} barre{total > 1 ? "s" : ""} en stock</p>} />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-8">
        {sections.map((s, i) => {
          const low = s.brutQty <= s.alertThreshold;
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => setSectionId(s.id)}
              style={{ "--i": i } as CSSProperties}
              className={cn(
                "glass animate-rise flex flex-col items-center rounded-2xl px-3 pb-3 pt-2 text-center transition-all hover:-translate-y-0.5",
                sectionId === s.id && "ring-2 ring-primary",
                low && "bg-danger/[0.05]",
              )}
            >
              <SectionVisual name={s.name} family={s.family} photoUrl={s.photoUrl} icon={s.icon} className="h-14 w-full" />
              <span className="font-head text-[15px] font-bold text-fg">{shortName(s.name)}</span>
              <span className={cn("font-mono text-[30px] font-semibold leading-none", low ? "text-danger" : "text-brand")}>{s.brutQty}</span>
              <span className="mt-1 text-[11.5px] text-subtle">
                {pending[s.id] ? `+${pending[s.id]} à recevoir` : low ? (s.brutQty === 0 ? "rupture" : "stock bas") : `alerte à ${s.alertThreshold}`}
              </span>
            </button>
          );
        })}
      </div>
      <Card className="mt-4">
        <div className="grid gap-4 p-5 sm:grid-cols-[minmax(0,1fr)_8rem_auto_auto] sm:items-end sm:p-6">
          <div>
            <Label htmlFor="b-section">Section</Label>
            <Select id="b-section" value={sectionId} onChange={(e) => setSectionId(e.target.value)}>
              {sections.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label htmlFor="b-qty">Nombre</Label>
            <Input id="b-qty" type="number" min={1} max={1000} inputMode="numeric" value={qty} onChange={(e) => setQty(e.target.value)} className="font-mono" />
          </div>
          <Button icon={<Plus className="size-4" />} loading={busy && !removing} onClick={() => submit(1)} className="h-12">
            Ajouter
          </Button>
          <Button variant="secondary" icon={<Minus className="size-4" />} onClick={() => setRemoving((r) => !r)} className="h-12">
            Retirer
          </Button>
          {removing && (
            <div className="flex flex-col gap-3 rounded-xl bg-sunken/70 p-4 sm:col-span-4 sm:flex-row sm:items-end">
              <div className="flex-1">
                <Label htmlFor="b-reason">
                  Motif du retrait <span className="ml-1 text-[12px] font-normal text-subtle">(choisissez ou écrivez)</span>
                </Label>
                <Input id="b-reason" list="b-reasons" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={90} placeholder="ex. Casse / défaut" />
                <datalist id="b-reasons">
                  {REASONS.map((r) => (
                    <option key={r} value={r} />
                  ))}
                </datalist>
              </div>
              <Button variant="danger" loading={busy} onClick={() => submit(-1)} className="h-12">
                Confirmer le retrait
              </Button>
            </div>
          )}
        </div>
        <p className="border-t border-line px-5 py-3 text-[13px] text-subtle sm:px-6">
          Chaque découpe dans une barre neuve retire automatiquement une barre du stock. Les commandes entrent en stock avec « Réception reçue ».
        </p>
      </Card>
    </section>
  );
}

/** Lecture d'une liste collée : « longueur » ou « numéro longueur » par ligne. */
function parseBulk(text: string) {
  const items: { length: number; num: number | null }[] = [];
  const lines = text.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    if (!lines[i].trim()) continue;
    const nums = lines[i].match(/\d+/g) ?? [];
    if (nums.length === 1) items.push({ length: Number(nums[0]), num: null });
    else if (nums.length === 2) items.push({ num: Number(nums[0]), length: Number(nums[1]) });
    else return { items, error: `Ligne ${i + 1} non comprise : « ${lines[i].trim()} ».` };
  }
  return { items, error: null as string | null };
}

function Chutes({ sections, chutes }: { sections: CutSection[]; chutes: CutChute[] }) {
  const [tab, setTab] = useState(sections.find((s) => chutes.some((c) => c.sectionId === s.id))?.id ?? sections[0]?.id ?? "");
  const [addSection, setAddSection] = useState(tab);
  const [mode, setMode] = useState<"one" | "bulk">("one");
  const [length, setLength] = useState("");
  const [num, setNum] = useState("");
  const [bulk, setBulk] = useState("");
  const [busy, start] = useTransition();
  const list = chutes.filter((c) => c.sectionId === tab).sort((a, b) => b.length - a.length || a.num - b.num);
  const totalM = chutes.reduce((s, c) => s + c.length, 0) / 1000;
  const addSec = sections.find((s) => s.id === addSection);
  const parsed = parseBulk(bulk);

  function send(items: { length: number; num: number | null }[], done: () => void) {
    start(async () => {
      const res = await addChutes({ sectionId: addSection, items });
      if (!res.ok) return void toast.error(res.error);
      const nums = res.data!.nums;
      if (nums.length === 1) {
        toast.success(items[0].num ? `Chute n° ${nums[0]} ajoutée au stock.` : `Chute ajoutée : écrivez n° ${nums[0]} dessus.`, { duration: 10000 });
      } else {
        toast.success(`${nums.length} chutes ajoutées (n° ${Math.min(...nums)} à ${Math.max(...nums)}).`, { duration: 10000 });
      }
      done();
      setTab(addSection);
    });
  }

  function add(e: React.FormEvent) {
    e.preventDefault();
    if (mode === "one") {
      send([{ length: Math.round(Number(length)), num: num.trim() ? Math.round(Number(num)) : null }], () => {
        setLength("");
        setNum("");
      });
    } else {
      if (parsed.error) return void toast.error(parsed.error);
      if (!parsed.items.length) return void toast.error("Collez au moins une ligne.");
      send(parsed.items, () => setBulk(""));
    }
  }

  return (
    <section>
      <SectionTitle
        title="Chutes en stock"
        aside={
          <p className="text-[14px] text-subtle">
            {chutes.length} chute{chutes.length > 1 ? "s" : ""} · {totalM.toLocaleString("fr-FR", { maximumFractionDigits: 1 })} m au total
          </p>
        }
      />
      <div className="flex flex-wrap gap-x-6 gap-y-3">
        {(["profile", "goulotte"] as const).map((fam) => {
          const group = sections.filter((s) => s.family === fam);
          if (!group.length) return null;
          return (
            <div key={fam} className="flex flex-wrap items-center gap-2">
              <span className="mr-1 text-[12px] font-semibold uppercase tracking-[0.1em] text-subtle">{FAMILY_LABELS[fam]}</span>
              {group.map((s) => {
            const n = chutes.filter((c) => c.sectionId === s.id);
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => setTab(s.id)}
                aria-pressed={tab === s.id}
                className={cn(
                  "flex shrink-0 items-center gap-2 rounded-full px-4 py-2 text-[14px] font-medium ring-1 transition-all",
                  tab === s.id ? "bg-primary text-white ring-primary" : "bg-surface text-muted ring-line hover:text-fg",
                )}
              >
                {shortName(s.name)}
                <span className={cn("rounded-full px-1.5 font-mono text-[12px]", tab === s.id ? "bg-white/20" : "bg-sunken")}>{n.length}</span>
              </button>
            );
              })}
            </div>
          );
        })}
      </div>
      <Card className="mt-4 overflow-hidden">
        {list.length === 0 ? (
          <p className="px-6 py-6 text-[14px] text-subtle">Aucune chute {sections.find((s) => s.id === tab)?.name ?? ""} en stock.</p>
        ) : (
          <ul className="grid gap-2 p-4 sm:grid-cols-2 sm:p-5 lg:grid-cols-3">
            {list.map((c) => (
              <li key={c.id} className="flex items-center gap-3 rounded-xl bg-sunken/60 py-2 pl-4 pr-2 ring-1 ring-line">
                <b className="rounded-lg bg-primary/[0.1] px-2 py-0.5 font-mono text-[14px] text-brand">n° {c.num}</b>
                <span className="font-mono text-[16px] font-semibold text-fg">{formatMm(c.length)}</span>
                <span className="flex-1 text-[12px] text-subtle">{new Date(c.createdAt).toLocaleDateString("fr-FR")}</span>
                <ConfirmButton
                  title={`Retirer la chute n° ${c.num} ?`}
                  description="À utiliser si la chute a disparu, est abîmée ou mal saisie. Elle sort du stock."
                  confirmLabel="Retirer"
                  ariaLabel={`Retirer la chute n° ${c.num}`}
                  icon={<Trash2 className="size-4" />}
                  onConfirm={() => removeChute(c.id)}
                />
              </li>
            ))}
          </ul>
        )}
        <form onSubmit={add} className="border-t border-line bg-sunken/50 px-5 py-4 sm:px-6">
          <div className="mb-4 flex flex-wrap items-center gap-2">
            <span className="mr-1 text-[14px] font-semibold text-fg">Ajouter au stock :</span>
            {(
              [
                ["one", "Une chute"],
                ["bulk", "Plusieurs chutes (inventaire)"],
              ] as const
            ).map(([m, label]) => (
              <button
                key={m}
                type="button"
                onClick={() => setMode(m)}
                aria-pressed={mode === m}
                className={cn(
                  "rounded-full px-3.5 py-1.5 text-[13.5px] font-medium ring-1 transition-all",
                  mode === m ? "bg-primary text-white ring-primary" : "bg-surface text-muted ring-line hover:text-fg",
                )}
              >
                {label}
              </button>
            ))}
          </div>
          <div className={cn("grid gap-4 sm:items-end", mode === "one" ? "sm:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_minmax(0,1fr)_auto]" : "sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)_auto]")}>
            <div className="self-start">
              <Label htmlFor="c-section">Section</Label>
              <Select id="c-section" value={addSection} onChange={(e) => setAddSection(e.target.value)}>
                {sections.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </Select>
            </div>
            {mode === "one" ? (
              <>
                <div>
                  <Label htmlFor="c-length">Longueur (mm)</Label>
                  <Input
                    id="c-length"
                    type="number"
                    min={1}
                    max={addSec?.barLength}
                    inputMode="numeric"
                    value={length}
                    onChange={(e) => setLength(e.target.value)}
                    className="font-mono"
                    required
                  />
                </div>
                <div>
                  <Label htmlFor="c-num">
                    N° déjà écrit <span className="ml-1 text-[12px] font-normal text-subtle">(facultatif)</span>
                  </Label>
                  <Input id="c-num" type="number" min={1} inputMode="numeric" value={num} onChange={(e) => setNum(e.target.value)} placeholder="automatique" className="font-mono" />
                </div>
              </>
            ) : (
              <div>
                <Label htmlFor="c-bulk">Une chute par ligne : longueur, ou numéro puis longueur</Label>
                <Textarea id="c-bulk" rows={5} value={bulk} onChange={(e) => setBulk(e.target.value)} placeholder={"850\n12 1240\n13 630"} className="font-mono" />
                <p className={cn("mt-1.5 text-[13px]", parsed.error ? "text-danger" : "text-subtle")}>
                  {parsed.error ?? `${parsed.items.length} chute${parsed.items.length > 1 ? "s" : ""} reconnue${parsed.items.length > 1 ? "s" : ""}. Sans numéro, le suivant est attribué. Copier-coller depuis Excel possible.`}
                </p>
              </div>
            )}
            <Button type="submit" loading={busy} icon={<Plus className="size-4" />} className="h-12 sm:self-start sm:mt-[26px]">
              {mode === "one" ? "Ajouter" : `Ajouter ${parsed.items.length || ""} chute${parsed.items.length > 1 ? "s" : ""}`}
            </Button>
          </div>
        </form>
      </Card>
    </section>
  );
}
