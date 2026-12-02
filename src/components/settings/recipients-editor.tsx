"use client";

import { Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { deleteRecipient, saveRecipient } from "@/app/(app)/methode/parametres/actions";
import { Button } from "@/components/ui/button";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { Input, Select, Switch } from "@/components/ui/form";
import { Section } from "./section";
import { useRun } from "./use-run";

type R = { id: string; email: string; name: string | null; criticality_id: string | null; request_type_id: string | null; active: boolean };
type Opt = { id: string; label: string };

export function RecipientsEditor({ items, criticalities, types }: { items: R[]; criticalities: Opt[]; types: Opt[] }) {
  const { pending, run } = useRun();
  const [email, setEmail] = useState("");
  const save = (r: R, patch: Partial<R>) =>
    run(() => saveRecipient(r.id, { email: r.email, name: r.name, criticality_id: r.criticality_id, request_type_id: r.request_type_id, active: r.active, ...patch }));

  return (
    <Section
      title="Destinataires automatiques"
      description="Reçoivent un e-mail à chaque création de ticket. Filtrez éventuellement par criticité ou par type de demande (vide = tous)."
    >
      <ul className="space-y-2">
        {items.map((r) => (
          <li key={r.id} className="grid gap-2 rounded-2xl bg-surface-strong/80 p-3 ring-1 ring-line md:grid-cols-[1fr_1fr_1fr_auto] md:items-center">
            <div className="min-w-0">
              <p className="truncate font-semibold text-fg">{r.email}</p>
              <Input defaultValue={r.name ?? ""} placeholder="Nom (facultatif)" className="mt-1 h-9 text-sm" onBlur={(e) => e.target.value !== (r.name ?? "") && save(r, { name: e.target.value || null })} aria-label="Nom" />
            </div>
            <Select value={r.criticality_id ?? ""} onChange={(e) => save(r, { criticality_id: e.target.value || null })} className="h-10 text-sm" aria-label="Criticité">
              <option value="">Toutes les criticités</option>
              {criticalities.map((c) => (
                <option key={c.id} value={c.id}>
                  Seulement : {c.label}
                </option>
              ))}
            </Select>
            <Select value={r.request_type_id ?? ""} onChange={(e) => save(r, { request_type_id: e.target.value || null })} className="h-10 text-sm" aria-label="Type">
              <option value="">Tous les types</option>
              {types.map((t) => (
                <option key={t.id} value={t.id}>
                  Seulement : {t.label}
                </option>
              ))}
            </Select>
            <div className="flex items-center gap-2">
              <Switch checked={r.active} disabled={pending} onChange={(b) => save(r, { active: b })} />
              <ConfirmButton size="sm" icon={<Trash2 className="size-4 text-rose-600" />} ariaLabel={`Retirer ${r.email}`} title={`Retirer ${r.email} ?`} confirmLabel="Retirer" onConfirm={() => deleteRecipient(r.id)} />
            </div>
          </li>
        ))}
        {items.length === 0 && <p className="text-sm text-subtle">Aucun destinataire : les adresses DEFAULT_NOTIFICATION_RECIPIENTS du fichier .env sont utilisées.</p>}
      </ul>
      <div className="mt-4 flex flex-col gap-2 sm:flex-row">
        <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="nouvelle.adresse@entreprise.fr" className="h-11 flex-1" aria-label="Nouvelle adresse" />
        <Button
          loading={pending}
          disabled={!email}
          icon={<Plus className="size-4" />}
          onClick={() => run(() => saveRecipient(null, { email, name: null, criticality_id: null, request_type_id: null, active: true }), () => setEmail(""))}
        >
          Ajouter
        </Button>
      </div>
    </Section>
  );
}
