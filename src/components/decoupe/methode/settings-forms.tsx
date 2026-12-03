"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Save } from "lucide-react";
import { saveCutSettings, saveOrderSettings } from "@/app/(app)/decoupe/methode/actions";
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

function Unit({ children }: { children: string }) {
  return <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-[14px] text-subtle">{children}</span>;
}

export function CutSettingsForm({ initial }: { initial: { barLength: number; kerf: number; minKeep: number; alertThreshold: number } }) {
  const [v, setV] = useState({
    barLength: String(initial.barLength),
    kerf: String(initial.kerf).replace(".", ","),
    minKeep: String(initial.minKeep),
    alertThreshold: String(initial.alertThreshold),
  });
  const [pending, run] = useSave();
  const set = (k: keyof typeof v) => (e: React.ChangeEvent<HTMLInputElement>) => setV((s) => ({ ...s, [k]: e.target.value }));

  const fields: { k: keyof typeof v; label: string; unit: string; hint: string; mode?: "decimal" }[] = [
    { k: "barLength", label: "Longueur d'une barre neuve", unit: "mm", hint: "Longueur des barres brutes livrées." },
    { k: "kerf", label: "Trait de scie", unit: "mm", hint: "Matière perdue à chaque coupe.", mode: "decimal" },
    { k: "minKeep", label: "Chute mini à garder", unit: "mm", hint: "En dessous, le reste est jeté. Utilisé si la section n'a ni réglage propre ni pièce machine." },
    { k: "alertThreshold", label: "Alerte stock bas", unit: "barres", hint: "Alerte quand il reste ce nombre de barres neuves ou moins." },
  ];

  return (
    <Card>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          run(() => saveCutSettings({ barLength: num(v.barLength), kerf: num(v.kerf), minKeep: num(v.minKeep), alertThreshold: num(v.alertThreshold) }));
        }}
        className="p-5 sm:p-6"
      >
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {fields.map((f) => (
            <Field key={f.k} label={f.label} htmlFor={`cs-${f.k}`} hint={f.hint} required>
              <div className="relative">
                <Input
                  id={`cs-${f.k}`}
                  inputMode={f.mode ?? "numeric"}
                  value={v[f.k]}
                  onChange={set(f.k)}
                  className="pr-16 font-mono"
                  required
                />
                <Unit>{f.unit}</Unit>
              </div>
            </Field>
          ))}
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
    supplier: initial.supplier,
    contactName: initial.contactName,
    contactEmail: initial.contactEmail,
    paymentTerms: initial.paymentTerms,
    vat: String(initial.vat).replace(".", ","),
    deliveryAddress: initial.deliveryAddress,
    leadWeeks: String(initial.leadWeeks),
    orderPrefix: initial.orderPrefix,
  });
  const [pending, run] = useSave();
  const set = (k: keyof typeof v) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setV((s) => ({ ...s, [k]: e.target.value }));
  const prefix = v.orderPrefix.toUpperCase().replace(/[^A-Z]/g, "").slice(0, 4);

  return (
    <Card>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          run(() => saveOrderSettings({ ...v, orderPrefix: prefix, vat: num(v.vat), leadWeeks: num(v.leadWeeks) }));
        }}
        className="p-5 sm:p-6"
      >
        <div className="grid gap-5 lg:grid-cols-2">
          <Field label="Fournisseur" htmlFor="os-supplier" hint="Nom et adresse, tels qu'ils apparaissent sur le bon.">
            <Textarea id="os-supplier" rows={4} value={v.supplier} onChange={set("supplier")} maxLength={400} placeholder={"Nom du fournisseur\nAdresse\nCode postal Ville"} />
          </Field>
          <Field label="Adresse de livraison" htmlFor="os-delivery">
            <Textarea id="os-delivery" rows={4} value={v.deliveryAddress} onChange={set("deliveryAddress")} maxLength={400} />
          </Field>
          <Field label="Contact (nom)" htmlFor="os-contact" hint="Vide : le nom de la personne qui crée le bon.">
            <Input id="os-contact" value={v.contactName} onChange={set("contactName")} maxLength={80} />
          </Field>
          <Field label="Contact (e-mail)" htmlFor="os-email">
            <Input id="os-email" type="email" value={v.contactEmail} onChange={set("contactEmail")} maxLength={120} />
          </Field>
          <Field label="Conditions de paiement" htmlFor="os-terms">
            <Input id="os-terms" value={v.paymentTerms} onChange={set("paymentTerms")} maxLength={120} placeholder="ex. 30 jours fin de mois" />
          </Field>
          <div className="grid grid-cols-3 gap-4">
            <Field label="TVA" htmlFor="os-vat" required>
              <div className="relative">
                <Input id="os-vat" inputMode="decimal" value={v.vat} onChange={set("vat")} className="pr-10 font-mono" required />
                <Unit>%</Unit>
              </div>
            </Field>
            <Field label="Délai" htmlFor="os-lead" required>
              <div className="relative">
                <Input id="os-lead" inputMode="numeric" value={v.leadWeeks} onChange={set("leadWeeks")} className="pr-14 font-mono" required />
                <Unit>sem.</Unit>
              </div>
            </Field>
            <Field label="Préfixe n°" htmlFor="os-prefix">
              <Input id="os-prefix" value={v.orderPrefix} onChange={set("orderPrefix")} maxLength={4} className="font-mono uppercase" />
            </Field>
            <p className="col-span-3 -mt-2 text-[13px] text-subtle">
              Délai : nombre de semaines entre le bon et la fabrication (planning). Prochain numéro :{" "}
              <b className="font-mono text-fg">
                {prefix}
                {String(initial.nextOrderNum).padStart(5, "0")}
              </b>
            </p>
          </div>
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
