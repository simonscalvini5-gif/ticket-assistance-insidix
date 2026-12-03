"use client";

import { useState, useTransition, type CSSProperties } from "react";
import { toast } from "sonner";
import { Pencil, Plus, Star, Trash2, X } from "lucide-react";
import { deleteMachine, deleteSection, deleteSupplier, makeDefaultSupplier, saveMachine, saveSection, saveSupplier } from "@/app/(app)/decoupe/(gestion)/actions";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { Field, Input, Label, Select, Switch, Textarea } from "@/components/ui/form";
import { Modal } from "@/components/ui/modal";
import { FAMILY_LABELS, formatEuro, formatMm, machineImage, machinePhoto, shortName } from "@/lib/decoupe/labels";
import type { CutMachine, CutSection, SectionIcon } from "@/lib/decoupe/load";
import type { Supplier } from "@/lib/decoupe/methode";
import { cn } from "@/lib/utils";
import { SectionVisual } from "../visuals";
import { PhotoField } from "./photo-field";
import { NumberField } from "./settings-forms";

type Family = "profile" | "goulotte";
type SectionRow = CutSection & { supplierRef: string; unitPrice: number };
type Result = { ok: true; message?: string } | { ok: false; error: string };

const num = (v: string) => (v.trim() === "" ? NaN : Number(v.replace(",", ".")));

function Off() {
  return <span className="rounded-full bg-sunken px-2 py-0.5 text-[11.5px] font-semibold uppercase tracking-[0.06em] text-subtle ring-1 ring-line">désactivée</span>;
}

/* ------------------------------------------------------------------ */
/*  Sections                                                          */
/* ------------------------------------------------------------------ */

type Defaults = { minKeep: number; barLength: number; alertThreshold: number };

export function SectionsEditor({ sections, defaults, suppliers }: { sections: SectionRow[]; defaults: Defaults; suppliers: Supplier[] }) {
  const defaultSupplier = suppliers.find((x) => x.active);
  const supplierName = (id: string | null) => (id ? suppliers.find((x) => x.id === id)?.name : defaultSupplier?.name) ?? "";
  const [editing, setEditing] = useState<SectionRow | "new" | null>(null);
  const [round, setRound] = useState(0);
  const open = (s: SectionRow | "new") => {
    setRound((r) => r + 1);
    setEditing(s);
  };

  return (
    <>
      <Card className="overflow-hidden">
        <ul className="divide-y divide-line">
          {sections.map((s, i) => (
            <li
              key={s.id}
              style={{ "--i": i } as CSSProperties}
              className={cn("animate-rise grid grid-cols-[4rem_minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 px-4 py-3 sm:px-5", !s.active && "opacity-60")}
            >
              <SectionVisual name={s.name} family={s.family} photoUrl={s.photoUrl} icon={s.icon} className="h-12 w-16" />
              <div className="min-w-0">
                <p className="flex flex-wrap items-center gap-2">
                  <b className="font-head text-[17px]">{shortName(s.name)}</b>
                  <span className="text-[13px] text-subtle">{FAMILY_LABELS[s.family]}</span>
                  {!s.active && <Off />}
                </p>
                <p className="mt-0.5 flex flex-wrap gap-x-4 gap-y-0.5 text-[13px] text-muted">
                  <span>
                    chute mini <b className="font-mono text-fg">{formatMm(s.effectiveMinKeep)}</b>
                    {s.minKeep == null && <span className="text-subtle"> (auto)</span>}
                  </span>
                  <span>
                    barre <b className="font-mono text-fg">{formatMm(s.barLength)}</b>
                  </span>
                  <span>
                    alerte ≤ <b className="font-mono text-fg">{s.alertThreshold}</b>
                  </span>
                  <span>
                    lot <b className="font-mono text-fg">{s.lotSize}</b>
                  </span>
                  <span>
                    {s.unitPrice > 0 ? <b className="font-mono text-fg">{formatEuro(s.unitPrice)}</b> : <span className="text-subtle">prix non renseigné</span>}
                    {s.supplierRef && <span className="font-mono text-subtle"> · {s.supplierRef}</span>}
                  </span>
                  {suppliers.length > 1 && supplierName(s.supplierId) && <span className="text-subtle">{supplierName(s.supplierId)}</span>}
                </p>
              </div>
              <Button variant="ghost" size="sm" icon={<Pencil className="size-4" />} onClick={() => open(s)}>
                Modifier
              </Button>
            </li>
          ))}
        </ul>
        <div className="border-t border-line bg-sunken/50 px-4 py-3 sm:px-5">
          <Button variant="secondary" icon={<Plus className="size-4" />} onClick={() => open("new")}>
            Nouvelle section
          </Button>
        </div>
      </Card>
      {editing && <SectionModal key={round} section={editing === "new" ? null : editing} defaults={defaults} suppliers={suppliers} onClose={() => setEditing(null)} />}
    </>
  );
}

function SectionModal({ section, defaults, suppliers, onClose }: { section: SectionRow | null; defaults: Defaults; suppliers: Supplier[]; onClose: () => void }) {
  const [name, setName] = useState(section?.name ?? "");
  const [family, setFamily] = useState<Family>(section?.family ?? "profile");
  const [minKeep, setMinKeep] = useState(section?.minKeep != null ? String(section.minKeep) : "");
  const [lot, setLot] = useState(String(section?.lotSize ?? 1));
  const [ref, setRef] = useState(section?.supplierRef ?? "");
  const [price, setPrice] = useState(section?.unitPrice ? String(section.unitPrice).replace(".", ",") : "");
  const [active, setActive] = useState(section?.active ?? true);
  const [barLength, setBarLength] = useState(section?.ownBarLength != null ? String(section.ownBarLength) : "");
  const [alert, setAlert] = useState(section?.ownAlertThreshold != null ? String(section.ownAlertThreshold) : "");
  const [supplierId, setSupplierId] = useState(section?.supplierId ?? "");
  const [photo, setPhoto] = useState(section?.photoUrl ?? "");
  const [icon, setIcon] = useState<SectionIcon | null>(section?.icon ?? null);
  const [pending, start] = useTransition();
  const auto = section?.autoMinKeep ?? defaults.minKeep;
  const defaultSupplier = suppliers.find((x) => x.active);
  const opt = (v: string) => (v.trim() === "" ? null : num(v));

  function save() {
    start(async () => {
      const res = await saveSection({
        id: section?.id,
        name,
        family,
        minKeep: opt(minKeep),
        lotSize: num(lot),
        barLength: opt(barLength),
        alertThreshold: opt(alert),
        supplierId: supplierId || null,
        photoUrl: photo,
        icon,
        active,
        supplierRef: ref,
        unitPrice: price.trim() === "" ? 0 : num(price),
      });
      if (!res.ok) return void toast.error(res.error);
      toast.success(res.message ?? "Section enregistrée.");
      onClose();
    });
  }

  return (
    <Modal
      open
      onClose={() => !pending && onClose()}
      title={section ? `Section ${shortName(section.name)}` : "Nouvelle section"}
      size="md"
      footer={
        <>
          {section && (
            <ConfirmButton
              variant="ghost"
              className="mr-auto text-danger"
              icon={<Trash2 className="size-4" />}
              title={`Supprimer la section ${shortName(section.name)} ?`}
              description="Possible seulement si elle n'a jamais servi. Sinon, désactivez-la : elle disparaît de l'atelier mais l'historique reste."
              confirmLabel="Supprimer"
              onConfirm={async () => {
                const res = (await deleteSection(section.id)) as Result;
                if (res.ok) onClose();
                return res;
              }}
            >
              Supprimer
            </ConfirmButton>
          )}
          <Button variant="secondary" onClick={onClose} disabled={pending}>
            Annuler
          </Button>
          <Button loading={pending} onClick={save}>
            Enregistrer
          </Button>
        </>
      }
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
        className="grid gap-5 sm:grid-cols-2"
      >
        <Field label="Nom" htmlFor="sec-name" hint="ex. 80X40 ou Goulotte 40x60" required>
          <Input id="sec-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} required data-autofocus />
        </Field>
        <div>
          <Label>Famille</Label>
          <div className="grid grid-cols-2 gap-2">
            {(["profile", "goulotte"] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFamily(f)}
                aria-pressed={family === f}
                className={cn(
                  "h-12 rounded-xl text-[14px] font-semibold ring-1 transition-all",
                  family === f ? "bg-primary text-white ring-primary" : "bg-surface text-muted ring-line-strong hover:text-fg",
                )}
              >
                {FAMILY_LABELS[f]}
              </button>
            ))}
          </div>
        </div>
        <Field label="Chute mini à garder" htmlFor="sec-min" hint={`Vide = automatique (${formatMm(auto)}, la plus petite pièce des machines).`}>
          <div className="relative">
            <Input id="sec-min" inputMode="numeric" value={minKeep} onChange={(e) => setMinKeep(e.target.value)} placeholder={`auto · ${auto}`} className="pr-14 font-mono" />
            <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-[14px] text-subtle">mm</span>
          </div>
        </Field>
        <Field label="Lot d'achat" htmlFor="sec-lot" hint="Les commandes sont arrondies à ce multiple." required>
          <div className="relative">
            <Input id="sec-lot" inputMode="numeric" value={lot} onChange={(e) => setLot(e.target.value)} className="pr-20 font-mono" required />
            <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-[14px] text-subtle">barres</span>
          </div>
        </Field>
        <Field label="Référence fournisseur" htmlFor="sec-ref">
          <Input id="sec-ref" value={ref} onChange={(e) => setRef(e.target.value)} maxLength={80} className="font-mono" />
        </Field>
        <Field label="Prix d'une barre (HT)" htmlFor="sec-price">
          <div className="relative">
            <Input id="sec-price" inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} placeholder="0,00" className="pr-10 font-mono" />
            <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-[14px] text-subtle">€</span>
          </div>
        </Field>
        <NumberField
          id="sec-bar"
          label="Longueur d'une barre neuve"
          unit="mm"
          required={false}
          value={barLength}
          onChange={setBarLength}
          placeholder={`général · ${defaults.barLength}`}
          hint="Vide = réglage général."
        />
        <NumberField
          id="sec-alert"
          label="Alerte stock bas"
          unit="barres"
          required={false}
          value={alert}
          onChange={setAlert}
          placeholder={`général · ${defaults.alertThreshold}`}
          hint="Vide = réglage général."
        />
        <Field label="Fournisseur" htmlFor="sec-supplier" hint={suppliers.length ? "Les barres de cette section seront commandées chez lui." : "Ajoutez vos fournisseurs dans la rubrique « Fournisseurs »."}>
          <Select id="sec-supplier" value={supplierId} onChange={(e) => setSupplierId(e.target.value)} disabled={!suppliers.length}>
            <option value="">Par défaut{defaultSupplier ? ` (${defaultSupplier.name})` : ""}</option>
            {suppliers.map((x) => (
              <option key={x.id} value={x.id}>
                {x.name}
                {x.active ? "" : " (désactivé)"}
              </option>
            ))}
          </Select>
        </Field>
        <div className="sm:col-span-2">
          <Label>Icône</Label>
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                [null, "Automatique"],
                ["square", "Carré"],
                ["rect", "Rectangle"],
              ] as const
            ).map(([value, label]) => (
              <button
                key={label}
                type="button"
                onClick={() => setIcon(value)}
                aria-pressed={icon === value}
                className={cn(
                  "flex flex-col items-center gap-1.5 rounded-xl px-2 pb-2 pt-3 text-[13.5px] font-semibold ring-1 transition-all",
                  icon === value ? "bg-primary/[0.07] text-brand ring-2 ring-primary" : "bg-surface text-muted ring-line-strong hover:text-fg",
                )}
              >
                <SectionVisual name={name || "40X40"} family={family} icon={value} className="h-12 w-20" />
                {label}
              </button>
            ))}
          </div>
          <p className="mt-1.5 text-[13px] text-subtle">Automatique : photo de la goulotte ou dessin du profilé d&apos;après son nom. Une photo importée passe avant l&apos;icône.</p>
        </div>
        <PhotoField
          folder="sections"
          value={photo}
          onChange={setPhoto}
          hint="Facultatif : remplace l'icône partout sur le site."
          preview={<SectionVisual name={name || "40X40"} family={family} icon={icon} className="h-full w-full" />}
        />
        <div className="sm:col-span-2">
          <Switch id="sec-active" checked={active} onChange={setActive} label="Section active" description="Désactivée : elle disparaît de l'atelier, des machines et des commandes." />
        </div>
        <button type="submit" hidden />
      </form>
    </Modal>
  );
}

/* ------------------------------------------------------------------ */
/*  Machines                                                          */
/* ------------------------------------------------------------------ */

type SecLite = { id: string; name: string; family: Family; active: boolean };

export function MachinesEditor({ machines, sections }: { machines: CutMachine[]; sections: SecLite[] }) {
  const [editing, setEditing] = useState<CutMachine | "new" | null>(null);
  const [round, setRound] = useState(0);
  const open = (m: CutMachine | "new") => {
    setRound((r) => r + 1);
    setEditing(m);
  };
  const name = (id: string) => sections.find((s) => s.id === id)?.name ?? "?";

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {machines.map((m, i) => {
          const per: Record<string, number> = {};
          m.pieces.forEach((p) => (per[p.sectionId] = (per[p.sectionId] ?? 0) + p.qty));
          return (
            <Card key={m.id} style={{ "--i": i } as CSSProperties} className={cn("animate-rise flex flex-col p-5", !m.active && "opacity-60")}>
              <div className="flex items-center gap-4">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={machineImage(m)} alt="" className="h-16 w-16 object-contain" />
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-2">
                    <b className="font-head text-[20px]">{m.name}</b>
                    {!m.active && <Off />}
                  </p>
                  <p className="text-[13px] text-subtle">
                    {m.pieces.reduce((s, p) => s + p.qty, 0)} pièces · {m.photoUrl ? "photo importée" : m.image === "cp3xl" ? "visuel CP3 XL" : "visuel CP3"}
                  </p>
                </div>
              </div>
              <p className="mt-3 flex flex-1 flex-wrap content-start gap-1.5">
                {Object.entries(per).map(([id, q]) => (
                  <span key={id} className="rounded-full bg-sunken px-2.5 py-0.5 font-mono text-[12.5px] text-muted ring-1 ring-line">
                    {name(id)} × {q}
                  </span>
                ))}
              </p>
              <Button variant="secondary" size="sm" className="mt-4 self-start" icon={<Pencil className="size-4" />} onClick={() => open(m)}>
                Modifier
              </Button>
            </Card>
          );
        })}
        <button
          type="button"
          onClick={() => open("new")}
          className="flex min-h-40 flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-line-strong text-[15px] font-semibold text-muted transition-colors hover:border-primary hover:text-brand"
        >
          <Plus className="size-6" />
          Nouvelle machine
        </button>
      </div>
      {editing && <MachineModal key={round} machine={editing === "new" ? null : editing} sections={sections} onClose={() => setEditing(null)} />}
    </>
  );
}

type PieceDraft = { key: number; sectionId: string; length: string; qty: string };

function MachineModal({ machine, sections, onClose }: { machine: CutMachine | null; sections: SecLite[]; onClose: () => void }) {
  const usable = sections.filter((s) => s.active || machine?.pieces.some((p) => p.sectionId === s.id));
  const [name, setName] = useState(machine?.name ?? "");
  const [image, setImage] = useState<"cp3" | "cp3xl">(machine?.image ?? "cp3");
  const [active, setActive] = useState(machine?.active ?? true);
  const [photo, setPhoto] = useState(machine?.photoUrl ?? "");
  const [pieces, setPieces] = useState<PieceDraft[]>(
    machine?.pieces.map((p, i) => ({ key: i, sectionId: p.sectionId, length: String(p.length), qty: String(p.qty) })) ?? [],
  );
  const [nextKey, setNextKey] = useState(1000);
  const [pending, start] = useTransition();

  const update = (key: number, patch: Partial<PieceDraft>) => setPieces((ps) => ps.map((p) => (p.key === key ? { ...p, ...patch } : p)));
  const addPiece = () => {
    const last = pieces[pieces.length - 1];
    setPieces((ps) => [...ps, { key: nextKey, sectionId: last?.sectionId ?? usable[0]?.id ?? "", length: "", qty: "1" }]);
    setNextKey((k) => k + 1);
  };

  function save() {
    const bad = pieces.findIndex((p) => !(num(p.length) > 0) || !(num(p.qty) > 0));
    if (bad >= 0) return void toast.error(`Pièce ${bad + 1} : renseignez la longueur et la quantité.`);
    start(async () => {
      const res = await saveMachine({
        id: machine?.id,
        name,
        image,
        photoUrl: photo,
        active,
        pieces: pieces.map((p) => ({ sectionId: p.sectionId, length: Math.round(num(p.length)), qty: Math.round(num(p.qty)) })),
      });
      if (!res.ok) return void toast.error(res.error);
      toast.success(res.message ?? "Machine enregistrée.");
      onClose();
    });
  }

  return (
    <Modal
      open
      onClose={() => !pending && onClose()}
      title={machine ? `Machine ${machine.name}` : "Nouvelle machine"}
      size="lg"
      footer={
        <>
          {machine && (
            <ConfirmButton
              variant="ghost"
              className="mr-auto text-danger"
              icon={<Trash2 className="size-4" />}
              title={`Supprimer la machine ${machine.name} ?`}
              description="Si elle est dans le planning, désactivez-la plutôt."
              confirmLabel="Supprimer"
              onConfirm={async () => {
                const res = (await deleteMachine(machine.id)) as Result;
                if (res.ok) onClose();
                return res;
              }}
            >
              Supprimer
            </ConfirmButton>
          )}
          <Button variant="secondary" onClick={onClose} disabled={pending}>
            Annuler
          </Button>
          <Button loading={pending} onClick={save}>
            Enregistrer
          </Button>
        </>
      }
    >
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Nom de la machine" htmlFor="m-name" hint="ex. CP3V2" required>
          <Input id="m-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} required data-autofocus />
        </Field>
        <div>
          <Label>Visuel</Label>
          <div className="grid grid-cols-2 gap-2">
            {(["cp3", "cp3xl"] as const).map((img) => (
              <button
                key={img}
                type="button"
                onClick={() => setImage(img)}
                aria-pressed={image === img}
                className={cn(
                  "flex h-12 items-center justify-center gap-2 rounded-xl text-[14px] font-semibold ring-1 transition-all",
                  image === img ? "bg-primary/[0.08] text-brand ring-2 ring-primary" : "bg-surface text-muted ring-line-strong hover:text-fg",
                )}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={machinePhoto(img)} alt="" className="h-8 w-8 object-contain" />
                {img === "cp3xl" ? "CP3 XL" : "CP3"}
              </button>
            ))}
          </div>
        </div>
        <div className="sm:col-span-2">
          <PhotoField
            folder="machines"
            label="Photo de la machine (facultatif)"
            value={photo}
            onChange={setPhoto}
            hint="Remplace le visuel CP3 / CP3 XL, par exemple pour un nouveau modèle."
            preview={
              // eslint-disable-next-line @next/next/no-img-element
              <img src={machinePhoto(image)} alt="" className="h-full w-full object-contain p-1" />
            }
          />
        </div>
        <div className="sm:col-span-2">
          <Switch id="m-active" checked={active} onChange={setActive} label="Machine active" description="Désactivée : elle n'est plus proposée dans l'atelier ni le planning." />
        </div>
      </div>

      <div className="mt-6">
        <p className="mb-2 flex items-baseline justify-between text-[13px] font-medium text-fg">
          Pièces à couper pour une machine
          <span className="font-normal text-subtle">{pieces.reduce((s, p) => s + (num(p.qty) || 0), 0)} pièces</span>
        </p>
        <div className="overflow-hidden rounded-xl ring-1 ring-line">
          <div className="grid grid-cols-[minmax(0,1fr)_6.5rem_4.5rem_2.5rem] gap-2 bg-sunken/70 px-3 py-2 text-[11.5px] font-semibold uppercase tracking-[0.08em] text-subtle">
            <span>Section</span>
            <span>Longueur</span>
            <span>Qté</span>
            <span />
          </div>
          {pieces.length === 0 && <p className="px-3 py-4 text-[14px] text-subtle">Aucune pièce : ajoutez la première ci-dessous.</p>}
          {pieces.map((p, i) => (
            <div key={p.key} className="grid grid-cols-[minmax(0,1fr)_6.5rem_4.5rem_2.5rem] items-center gap-2 border-t border-line px-3 py-2">
              <Select aria-label={`Section de la pièce ${i + 1}`} value={p.sectionId} onChange={(e) => update(p.key, { sectionId: e.target.value })} className="h-10 text-[14px]">
                {usable.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </Select>
              <Input aria-label={`Longueur de la pièce ${i + 1} en mm`} inputMode="numeric" value={p.length} onChange={(e) => update(p.key, { length: e.target.value })} placeholder="mm" className="h-10 px-3 font-mono text-[14px]" />
              <Input aria-label={`Quantité de la pièce ${i + 1}`} inputMode="numeric" value={p.qty} onChange={(e) => update(p.key, { qty: e.target.value })} className="h-10 px-3 font-mono text-[14px]" />
              <button
                type="button"
                onClick={() => setPieces((ps) => ps.filter((x) => x.key !== p.key))}
                aria-label={`Retirer la pièce ${i + 1}`}
                className="grid size-9 place-items-center rounded-lg text-subtle transition-colors hover:bg-danger/10 hover:text-danger"
              >
                <X className="size-4" />
              </button>
            </div>
          ))}
        </div>
        <Button variant="secondary" size="sm" className="mt-3" icon={<Plus className="size-4" />} onClick={addPiece} disabled={!usable.length}>
          Ajouter une pièce
        </Button>
      </div>
    </Modal>
  );
}

/* ------------------------------------------------------------------ */
/*  Fournisseurs                                                      */
/* ------------------------------------------------------------------ */

export function SuppliersEditor({ suppliers, sectionCounts }: { suppliers: Supplier[]; sectionCounts: Record<string, number> }) {
  const [editing, setEditing] = useState<Supplier | "new" | null>(null);
  const [round, setRound] = useState(0);
  const [pending, start] = useTransition();
  const open = (x: Supplier | "new") => {
    setRound((r) => r + 1);
    setEditing(x);
  };
  const def = suppliers.find((x) => x.active);

  return (
    <>
      <Card className="overflow-hidden">
        {suppliers.length === 0 ? (
          <p className="px-5 py-5 text-[14px] text-muted sm:px-6">Aucun fournisseur. Ajoutez-en un : son nom, son adresse et ses conditions de paiement seront repris sur les bons de commande.</p>
        ) : (
          <ul className="divide-y divide-line">
            {suppliers.map((x) => (
              <li key={x.id} className={cn("flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-3.5 sm:px-6", !x.active && "opacity-60")}>
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-2">
                    <b className="font-head text-[17px]">{x.name}</b>
                    {x.id === def?.id && (
                      <span className="rounded-full bg-accent/25 px-2 py-0.5 text-[11.5px] font-semibold uppercase tracking-[0.06em] text-fg">par défaut</span>
                    )}
                    {!x.active && <Off />}
                  </p>
                  <p className="mt-0.5 truncate text-[13px] text-muted">
                    {[x.address.replace(/\s*\n\s*/g, ", "), x.paymentTerms].filter(Boolean).join(" · ") || "Adresse à compléter"}
                    {sectionCounts[x.id] ? <span className="text-subtle"> · {sectionCounts[x.id]} section{sectionCounts[x.id] > 1 ? "s" : ""}</span> : null}
                  </p>
                </div>
                {x.id !== def?.id && (
                  <Button
                    variant="ghost"
                    size="sm"
                    icon={<Star className="size-4" />}
                    disabled={pending}
                    onClick={() =>
                      start(async () => {
                        const res = await makeDefaultSupplier(x.id);
                        if (res.ok) toast.success(res.message ?? "Fournisseur par défaut modifié.");
                        else toast.error(res.error);
                      })
                    }
                  >
                    Par défaut
                  </Button>
                )}
                <Button variant="ghost" size="sm" icon={<Pencil className="size-4" />} onClick={() => open(x)}>
                  Modifier
                </Button>
              </li>
            ))}
          </ul>
        )}
        <div className="border-t border-line bg-sunken/50 px-5 py-3 sm:px-6">
          <Button variant="secondary" icon={<Plus className="size-4" />} onClick={() => open("new")}>
            Nouveau fournisseur
          </Button>
        </div>
      </Card>
      {editing && <SupplierModal key={round} supplier={editing === "new" ? null : editing} onClose={() => setEditing(null)} />}
    </>
  );
}

function SupplierModal({ supplier, onClose }: { supplier: Supplier | null; onClose: () => void }) {
  const [v, setV] = useState({
    name: supplier?.name ?? "",
    address: supplier?.address ?? "",
    contact: supplier?.contact ?? "",
    paymentTerms: supplier?.paymentTerms ?? "30 jours fin de mois",
  });
  const [active, setActive] = useState(supplier?.active ?? true);
  const [pending, start] = useTransition();
  const set = (k: keyof typeof v) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setV((x) => ({ ...x, [k]: e.target.value }));

  function save() {
    start(async () => {
      const res = await saveSupplier({ id: supplier?.id, ...v, active });
      if (!res.ok) return void toast.error(res.error);
      toast.success(res.message ?? "Fournisseur enregistré.");
      onClose();
    });
  }

  return (
    <Modal
      open
      onClose={() => !pending && onClose()}
      title={supplier ? `Fournisseur ${supplier.name}` : "Nouveau fournisseur"}
      size="md"
      footer={
        <>
          {supplier && (
            <ConfirmButton
              variant="ghost"
              className="mr-auto text-danger"
              icon={<Trash2 className="size-4" />}
              title={`Supprimer le fournisseur ${supplier.name} ?`}
              description="Ses sections passent au fournisseur par défaut. Les bons déjà créés restent inchangés."
              confirmLabel="Supprimer"
              onConfirm={async () => {
                const res = (await deleteSupplier(supplier.id)) as Result;
                if (res.ok) onClose();
                return res;
              }}
            >
              Supprimer
            </ConfirmButton>
          )}
          <Button variant="secondary" onClick={onClose} disabled={pending}>
            Annuler
          </Button>
          <Button loading={pending} onClick={save}>
            Enregistrer
          </Button>
        </>
      }
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
        className="grid gap-5"
      >
        <Field label="Nom" htmlFor="sup-name" required>
          <Input id="sup-name" value={v.name} onChange={set("name")} maxLength={80} required data-autofocus />
        </Field>
        <Field label="Adresse" htmlFor="sup-address" hint="Telle qu'elle apparaît sur le bon de commande.">
          <Textarea id="sup-address" rows={3} value={v.address} onChange={set("address")} maxLength={400} placeholder={"Rue\nCode postal Ville"} />
        </Field>
        <Field label="Contact chez le fournisseur" htmlFor="sup-contact" hint="Nom, téléphone, e-mail : imprimé sous l'adresse.">
          <Input id="sup-contact" value={v.contact} onChange={set("contact")} maxLength={200} />
        </Field>
        <Field label="Conditions de paiement" htmlFor="sup-terms">
          <Input id="sup-terms" value={v.paymentTerms} onChange={set("paymentTerms")} maxLength={120} />
        </Field>
        <Switch id="sup-active" checked={active} onChange={setActive} label="Fournisseur actif" description="Désactivé : il n'est plus proposé par défaut." />
        <button type="submit" hidden />
      </form>
    </Modal>
  );
}
