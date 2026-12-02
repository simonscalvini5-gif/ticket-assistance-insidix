"use client";

import { Archive } from "lucide-react";
import { useState } from "react";
import { archiveOldTickets, saveAppSettings } from "@/app/(app)/methode/parametres/actions";
import { Button } from "@/components/ui/button";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { Field, Input } from "@/components/ui/form";
import type { GeneralSettings } from "@/lib/settings";
import { Section } from "./section";
import { useRun } from "./use-run";

export function DataTools({ general, eligible, archived }: { general: GeneralSettings; eligible: number; archived: number }) {
  const { pending, run } = useRun();
  const [days, setDays] = useState(general.archive_after_days);
  const [prefix, setPrefix] = useState(general.ticket_prefix);
  return (
    <>
      <Section
        title="Archiver les anciens tickets"
        description={`Les tickets clôturés ou rejetés depuis plus de ${general.archive_after_days} jours disparaissent des listes (ils restent consultables avec le filtre « Inclure les archives » et dans le dashboard). Déjà archivés : ${archived}.`}
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <Field label="Clôturés depuis plus de (jours)" htmlFor="ar-days" required>
            <Input id="ar-days" type="number" min={7} max={3650} value={days} onChange={(e) => setDays(Number(e.target.value))} className="sm:w-40" />
          </Field>
          <Button variant="secondary" loading={pending} disabled={days === general.archive_after_days} onClick={() => run(() => saveAppSettings("general", { ...general, archive_after_days: days }))}>
            Enregistrer la durée
          </Button>
          <ConfirmButton
            variant="primary"
            size="md"
            confirmVariant="primary"
            icon={<Archive className="size-4" />}
            disabled={eligible === 0}
            title={`Archiver ${eligible} ticket${eligible > 1 ? "s" : ""} ?`}
            description="L'archivage est réversible ticket par ticket (rien n'est supprimé)."
            confirmLabel="Archiver"
            onConfirm={async () => {
              const r = await archiveOldTickets(general.archive_after_days);
              return r.ok ? { ok: true, message: `${r.data?.count ?? 0} ticket(s) archivé(s)` } : r;
            }}
          >
            Archiver maintenant ({eligible})
          </ConfirmButton>
        </div>
      </Section>
      <Section title="Numérotation des tickets" description="Préfixe des numéros (TDM-2026-0001). Le compteur repart à 0001 chaque année ; les numéros existants ne changent pas.">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <Field label="Préfixe" htmlFor="prefix" required hint="1 à 8 lettres majuscules ou chiffres">
            <Input id="prefix" value={prefix} maxLength={8} onChange={(e) => setPrefix(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))} className="font-mono sm:w-40" />
          </Field>
          <p className="pb-3 font-mono text-sm text-subtle">
            Aperçu : {prefix || "TDM"}-{new Date().getFullYear()}-0042
          </p>
          <Button loading={pending} disabled={prefix === general.ticket_prefix || !prefix} onClick={() => run(() => saveAppSettings("general", { ...general, ticket_prefix: prefix }))}>
            Enregistrer
          </Button>
        </div>
      </Section>
    </>
  );
}
