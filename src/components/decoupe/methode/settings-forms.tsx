"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Save } from "lucide-react";
import { saveCutSettings, saveOrderSettings } from "@/app/(app)/decoupe/(gestion)/actions";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, Input, Textarea } from "@/components/ui/form";
import type { OrderSettings } from "@/lib/decoupe/methode";

type Result = { ok: true; message?: string } | { ok: false; error: string };

function useSave() {
  const [pending, start] = useTransition();
  const run = (fn: () => Promise<Result>) =>
    start(async () => {
      const res = await fn();
      if (res.ok) toast.success(res.message ?? "Enregistré.");
      else toast.error(res.error);
    });
  return [pending, run] as const;
}

const num = (v: string) => (v.trim() === "" ? NaN : Number(v.replace(",", ".")));

export function Unit({ children }: { children: string }) {
  return <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-[14px] text-subtle">{children}</span>;
}

/** Champ numérique avec unité à droite. */
export function NumberField({
  id,
  label,
  hint,
  unit,
  value,
  onChange,
  placeholder,
  required = true,
  decimal,
}: {
  id: string;
  label: string;
  hint?: string;
  unit?: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  required?: boolean;
  decimal?: boolean;
}) {
  return (
    <Field label={label} htmlFor={id} hint={hint} required={required}>
      <div className="relative">
        <Input
          id={id}
          inputMode={decimal ? "decimal" : "numeric"}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className={unit ? "pr-20 font-mono" : "font-mono"}
          required={required}
        />
        {unit && <Unit>{unit}</Unit>}
      </div>
    </Field>
  );
}

export function CutSettingsForm({ initial }: { initial: { barLength: number; kerf: number; minKeep: number; alertThreshold: number; nextChuteNum: number } }) {
  const [v, setV] = useState({
    barLength: String(initial.barLength),
    kerf: String(initial.kerf).replace(".", ","),
    minKeep: String(initial.minKeep),
    alertThreshold: String(initial.alertThreshold),
    nextChuteNum: String(initial.nextChuteNum),
  });
  const [pending, run] = useSave();
  const set = (k: keyof typeof v) => (val: string) => setV((s) => ({ ...s, [k]: val }));

  return (
    <Card>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          run(() =>
            saveCutSettings({
              barLength: num(v.barLength),
              kerf: num(v.kerf),
              minKeep: num(v.minKeep),
              alertThreshold: num(v.alertThreshold),
              nextChuteNum: num(v.nextChuteNum),
            }),
          );
        }}
        className="p-5 sm:p-6"
      >
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          <NumberField id="cs-barLength" label="Longueur d'une barre neuve" unit="mm" hint="Par défaut ; une section peut avoir la sienne." value={v.barLength} onChange={set("barLength")} />
          <NumberField id="cs-kerf" label="Trait de scie" unit="mm" hint="Matière perdue à chaque coupe." value={v.kerf} onChange={set("kerf")} decimal />
          <NumberField
            id="cs-minKeep"
            label="Chute mini à garder"
            unit="mm"
            hint="En dessous, le reste est jeté. Utilisé si la section n'a ni réglage propre ni pièce machine."
            value={v.minKeep}
            onChange={set("minKeep")}
          />
          <NumberField id="cs-alert" label="Alerte stock bas" unit="barres" hint="Alerte quand il reste ce nombre de barres neuves ou moins (par défaut)." value={v.alertThreshold} onChange={set("alertThreshold")} />
          <NumberField
            id="cs-nextNum"
            label="Prochain numéro de chute"
            hint="Numéro écrit sur la prochaine chute gardée, pour continuer votre numérotation. Toujours au-dessus des numéros en stock."
            value={v.nextChuteNum}
            onChange={set("nextChuteNum")}
          />
        </div>
        <div className="mt-6 flex justify-end">
          <Button type="submit" loading={pending} icon={<Save className="size-4" />}>
            Enregistrer
          </Button>
        </div>
      </form>
    </Card>
  );
}

export function OrderSettingsForm({ initial }: { initial: OrderSettings }) {
  const [v, setV] = useState({
    contactName: initial.contactName,
    contactEmail: initial.contactEmail,
    vat: String(initial.vat).replace(".", ","),
    deliveryAddress: initial.deliveryAddress,
    leadWeeks: String(initial.leadWeeks),
    lateDays: String(initial.lateDays),
    notes: initial.notes,
    orderPrefix: initial.orderPrefix,
    nextOrderNum: String(initial.nextOrderNum),
  });
  const [pending, run] = useSave();
  const set = (k: keyof typeof v) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setV((s) => ({ ...s, [k]: e.target.value }));
  const setNum = (k: keyof typeof v) => (val: string) => setV((s) => ({ ...s, [k]: val }));
  const prefix = v.orderPrefix.toUpperCase().replace(/[^A-Z]/g, "").slice(0, 4);
  const next = Math.max(1, Math.round(num(v.nextOrderNum)) || 1);

  return (
    <Card>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          run(() =>
            saveOrderSettings({
              ...v,
              orderPrefix: prefix,
              vat: num(v.vat),
              leadWeeks: num(v.leadWeeks),
              lateDays: num(v.lateDays),
              nextOrderNum: num(v.nextOrderNum),
            }),
          );
        }}
        className="p-5 sm:p-6"
      >
        <div className="grid gap-5 lg:grid-cols-2">
          <Field label="Adresse de livraison" htmlFor="os-delivery">
            <Textarea id="os-delivery" rows={4} value={v.deliveryAddress} onChange={set("deliveryAddress")} maxLength={400} />
          </Field>
          <div className="grid content-start gap-5">
            <Field label="Contact Insidix (nom)" htmlFor="os-contact" hint="Vide : le nom de la personne qui crée le bon.">
              <Input id="os-contact" value={v.contactName} onChange={set("contactName")} maxLength={80} />
            </Field>
            <Field label="Contact Insidix (e-mail)" htmlFor="os-email">
              <Input id="os-email" type="email" value={v.contactEmail} onChange={set("contactEmail")} maxLength={120} />
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:col-span-2 lg:grid-cols-5">
            <NumberField id="os-vat" label="TVA" unit="%" value={v.vat} onChange={setNum("vat")} decimal />
            <NumberField id="os-lead" label="Délai de commande" unit="sem." hint="Bon à créer ce nombre de semaines avant la fabrication." value={v.leadWeeks} onChange={setNum("leadWeeks")} />
            <NumberField id="os-late" label="Relance après" unit="jours" hint="Alerte si la livraison n'est pas reçue." value={v.lateDays} onChange={setNum("lateDays")} />
            <Field label="Préfixe des n°" htmlFor="os-prefix" hint="0 à 4 lettres.">
              <Input id="os-prefix" value={v.orderPrefix} onChange={set("orderPrefix")} maxLength={4} className="font-mono uppercase" />
            </Field>
            <NumberField id="os-next" label="Prochain n° de bon" value={v.nextOrderNum} onChange={setNum("nextOrderNum")} hint={`Prochain bon : ${prefix}${String(next).padStart(5, "0")}`} />
          </div>
          <Field label="Mentions en bas du bon" htmlFor="os-notes" hint="ex. « Merci de rappeler le numéro de commande sur le bon de livraison. »" className="lg:col-span-2">
            <Textarea id="os-notes" rows={3} value={v.notes} onChange={set("notes")} maxLength={600} />
          </Field>
        </div>
        <div className="mt-6 flex justify-end">
          <Button type="submit" loading={pending} icon={<Save className="size-4" />}>
            Enregistrer
          </Button>
        </div>
      </form>
    </Card>
  );
}
