"use client";

import { useState } from "react";
import { saveAppSettings } from "@/app/(app)/methode/parametres/actions";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/form";
import type { GeneralSettings } from "@/lib/settings";
import { Section } from "./section";
import { useRun } from "./use-run";

export function LinkSettings({ general }: { general: GeneralSettings }) {
  const { pending, run } = useRun();
  const [days, setDays] = useState(general.info_request_expiry_days);
  const [uses, setUses] = useState(general.info_request_max_uses);
  return (
    <Section title="Liens de réponse « Demander des infos »" description="Durée de validité et nombre maximal de réponses par lien sécurisé.">
      <div className="grid gap-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
        <Field label="Validité (jours)" htmlFor="l-days" required>
          <Input id="l-days" type="number" min={1} max={60} value={days} onChange={(e) => setDays(Number(e.target.value))} />
        </Field>
        <Field label="Réponses maximum" htmlFor="l-uses" required>
          <Input id="l-uses" type="number" min={1} max={20} value={uses} onChange={(e) => setUses(Number(e.target.value))} />
        </Field>
        <Button loading={pending} onClick={() => run(() => saveAppSettings("general", { ...general, info_request_expiry_days: days, info_request_max_uses: uses }))}>
          Enregistrer
        </Button>
      </div>
    </Section>
  );
}
