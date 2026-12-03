"use client";

import { useState } from "react";
import { saveAppSettings } from "@/app/(app)/methode/parametres/actions";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Switch } from "@/components/ui/form";
import { INDICATOR_KEYS, INDICATORS, objectiveText, type IndicatorSettings } from "@/lib/indicators/definitions";
import { Section } from "./section";
import { useRun } from "./use-run";

/** Onglet « Paramètres » du classeur : année, calcul des délais, objectifs, seuils d'alerte et sens. */
export function IndicatorSettingsForm({ settings }: { settings: IndicatorSettings }) {
  const { pending, run } = useRun();
  const [v, setV] = useState(settings);
  const setItem = (key: keyof IndicatorSettings["items"], patch: Partial<IndicatorSettings["items"][typeof key]>) =>
    setV((x) => ({ ...x, items: { ...x.items, [key]: { ...x.items[key], ...patch } } }));

  return (
    <Section
      title="Indicateurs Méthodes"
      description="Sens « Hausse » : dans la cible si ≥ objectif, vigilance si ≥ seuil, sinon hors cible. Sens « Baisse » : dans la cible si ≤ objectif, vigilance si ≤ seuil, sinon hors cible."
      actions={
        <Button loading={pending} onClick={() => run(() => saveAppSettings("indicators", v))}>
          Enregistrer
        </Button>
      }
    >
      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <Field label="Année de suivi" htmlFor="i-year" required hint="Année affichée par défaut (réactivité et NC)">
          <Input id="i-year" type="number" min={2000} max={2100} value={v.year} onChange={(e) => setV({ ...v, year: Number(e.target.value) })} />
        </Field>
        <Field label="Calcul des délais" htmlFor="i-mode" required hint="Calendaires = clôture − ouverture ; ouvrés = lundi → vendredi">
          <Select id="i-mode" value={v.delay_mode} onChange={(e) => setV({ ...v, delay_mode: e.target.value as "calendaires" | "ouvres" })}>
            <option value="calendaires">Calendaires</option>
            <option value="ouvres">Ouvrés</option>
          </Select>
        </Field>
        <div className="rounded-md border border-line bg-sunken/60 p-4">
          <Switch checked={v.include_suggestions} onChange={(b) => setV({ ...v, include_suggestions: b })} label="Compter les suggestions" description="Les tickets « suggestion » comptent comme demandes (réactivité)" />
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[820px] text-sm">
          <thead className="bg-sunken text-[11px] font-semibold uppercase tracking-wider text-subtle">
            <tr>
              <th className="px-3 py-2.5 text-left">Catégorie</th>
              <th className="px-3 py-2.5 text-left">Indicateur</th>
              <th className="px-3 py-2.5 text-center">Unité</th>
              <th className="px-3 py-2.5 text-center">Sens</th>
              <th className="px-3 py-2.5 text-center">Objectif</th>
              <th className="px-3 py-2.5 text-center">Seuil d&apos;alerte</th>
            </tr>
          </thead>
          <tbody>
            {INDICATOR_KEYS.map((k) => {
              const def = INDICATORS[k];
              const it = v.items[k];
              return (
                <tr key={k} className="border-t border-line">
                  <td className="px-3 py-2 font-mono text-[10.5px] font-medium uppercase tracking-[0.1em] text-muted">
                    {def.category}
                  </td>
                  <td className="px-3 py-2">
                    <p className="font-semibold text-fg">{def.label}</p>
                    <p className="text-xs text-subtle">{def.formula}</p>
                    <p className="mt-0.5 text-xs text-brand">{objectiveText(def.unit, it)}</p>
                  </td>
                  <td className="px-3 py-2 text-center text-muted">{def.unit}</td>
                  <td className="px-3 py-2">
                    <Select value={it.sense} onChange={(e) => setItem(k, { sense: e.target.value as "hausse" | "baisse" })} className="h-10 text-sm" aria-label={`Sens – ${def.label}`}>
                      <option value="hausse">Hausse</option>
                      <option value="baisse">Baisse</option>
                    </Select>
                  </td>
                  <td className="px-3 py-2">
                    <Input type="number" step="any" min={0} value={it.objective} onChange={(e) => setItem(k, { objective: Number(e.target.value) })} className="h-10 text-center" aria-label={`Objectif – ${def.label}`} />
                  </td>
                  <td className="px-3 py-2">
                    <Input type="number" step="any" min={0} value={it.alert} onChange={(e) => setItem(k, { alert: Number(e.target.value) })} className="h-10 text-center" aria-label={`Seuil d'alerte – ${def.label}`} />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </Section>
  );
}
