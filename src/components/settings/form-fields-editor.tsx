"use client";

import { Lock, Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { deleteFormField, reorderList, saveFormField, toggleFormField } from "@/app/(app)/methode/parametres/actions";
import { Button } from "@/components/ui/button";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { Field, Input, Select, Switch, Textarea } from "@/components/ui/form";
import { Modal } from "@/components/ui/modal";
import { FIELD_TYPE_LABELS, fieldOptions, STEP_LABELS, type FieldType, type FormField } from "@/lib/tickets/form";
import { cn } from "@/lib/utils";
import { Section } from "./section";
import { SortableList } from "./sortable";
import { useRun } from "./use-run";

const STEPS = ["localisation", "description", "impact", "pieces_jointes"] as const;
const APPLIES: Record<string, string> = { all: "Tous les types", probleme: "Problèmes / demandes", suggestion: "Suggestions" };

export function FormFieldsEditor({ fields }: { fields: FormField[] }) {
  const { pending, run } = useRun();
  const [editing, setEditing] = useState<FormField | { step: string } | null>(null);
  return (
    <>
      <Section
        title="Formulaire de ticket"
        description="Les étapes « Type » et « Criticité » sont fixes. Pour les autres, ajoutez des champs (texte, liste, nombre, date, oui/non, photo), rendez-les obligatoires ou facultatifs, masquez-les ou changez leur ordre. Les champs d'origine peuvent être masqués mais pas supprimés."
      >
        <div className="flex flex-wrap gap-2 text-xs text-subtle">
          <span className="inline-flex items-center gap-1 rounded-full bg-fg/5 px-2.5 py-1">
            <Lock className="size-3" /> Champ indispensable
          </span>
          <span className="rounded-full bg-brand/10 px-2.5 py-1 font-semibold text-brand">Champ personnalisé</span>
        </div>
      </Section>
      {STEPS.map((step, i) => {
        const list = fields.filter((f) => f.step === step).sort((a, b) => a.position - b.position);
        return (
          <Section
            key={step}
            title={`Étape ${i + 3} – ${STEP_LABELS[step]}`}
            actions={
              <Button size="sm" variant="secondary" icon={<Plus className="size-4" />} onClick={() => setEditing({ step })}>
                Ajouter un champ
              </Button>
            }
          >
            <SortableList
              items={list}
              disabled={pending}
              onCommit={(ids) => run(() => reorderList("form_fields", ids))}
              render={(f) => (
                <div className={cn("flex flex-col gap-2 md:flex-row md:items-center", !f.visible && "opacity-55")}>
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-2 font-semibold text-fg">
                      {f.label}
                      {f.locked && <Lock className="size-3.5 text-subtle" aria-label="Indispensable" />}
                      {!f.is_system && <span className="rounded-full bg-brand/10 px-2 py-0.5 text-[11px] font-bold text-brand">Personnalisé</span>}
                    </p>
                    <p className="text-xs text-subtle">
                      {FIELD_TYPE_LABELS[f.type]} · {APPLIES[f.applies_to]}
                      {f.type === "list" && !f.is_system ? ` · ${fieldOptions(f).length} choix` : ""}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-3">
                    <label className="flex items-center gap-2 text-sm text-muted">
                      <Switch checked={f.required || f.locked} disabled={f.locked || pending} onChange={(b) => run(() => toggleFormField(f.id, { required: b }))} />
                      Obligatoire
                    </label>
                    <label className="flex items-center gap-2 text-sm text-muted">
                      <Switch checked={f.visible} disabled={f.locked || pending} onChange={(b) => run(() => toggleFormField(f.id, { visible: b }))} />
                      Visible
                    </label>
                    <Button size="sm" variant="ghost" icon={<Pencil className="size-4" />} onClick={() => setEditing(f)} aria-label={`Modifier ${f.label}`} />
                    {!f.is_system && (
                      <ConfirmButton
                        size="sm"
                        icon={<Trash2 className="size-4 text-rose-600" />}
                        ariaLabel={`Supprimer ${f.label}`}
                        title={`Supprimer le champ « ${f.label} » ?`}
                        description="Le champ disparaît du formulaire. Les valeurs déjà saisies restent enregistrées dans les tickets."
                        confirmLabel="Supprimer"
                        onConfirm={() => deleteFormField(f.id)}
                      />
                    )}
                  </div>
                </div>
              )}
            />
          </Section>
        );
      })}
      {editing && <FieldModal field={"id" in editing ? editing : null} step={"id" in editing ? editing.step : editing.step} onClose={() => setEditing(null)} />}
    </>
  );
}

function FieldModal({ field, step, onClose }: { field: FormField | null; step: string; onClose: () => void }) {
  const { pending, run } = useRun();
  const custom = !field || !field.is_system;
  const [v, setV] = useState({
    label: field?.label ?? "",
    help_text: field?.help_text ?? "",
    placeholder: field?.placeholder ?? "",
    type: (field?.type ?? "text") as FieldType,
    step: (field?.step ?? step) as (typeof STEPS)[number],
    applies_to: (field?.applies_to ?? "all") as "all" | "probleme" | "suggestion",
    required: field?.required ?? false,
    visible: field?.visible ?? true,
    options: field ? fieldOptions(field).map((o) => o.label).join("\n") : "",
  });

  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      title={field ? `Modifier « ${field.label} »` : "Nouveau champ"}
      description={custom ? "Les valeurs sont enregistrées avec chaque ticket et affichées sur sa page." : "Champ d'origine : seuls le libellé, l'aide et l'application sont modifiables."}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Annuler
          </Button>
          <Button
            loading={pending}
            onClick={() =>
              run(
                () =>
                  saveFormField(field?.id ?? null, {
                    ...v,
                    help_text: v.help_text || null,
                    placeholder: v.placeholder || null,
                    options: v.type === "list" ? v.options.split("\n").map((s) => s.trim()).filter(Boolean) : [],
                  }),
                onClose,
              )
            }
          >
            Enregistrer
          </Button>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Libellé (question posée)" htmlFor="ff-label" required className="sm:col-span-2">
          <Input id="ff-label" value={v.label} maxLength={120} onChange={(e) => setV({ ...v, label: e.target.value })} placeholder="Ex. : Numéro de lot" />
        </Field>
        <Field label="Type de champ" htmlFor="ff-type" required>
          <Select id="ff-type" value={v.type} disabled={!custom} onChange={(e) => setV({ ...v, type: e.target.value as FieldType })}>
            {Object.entries(FIELD_TYPE_LABELS).map(([k, label]) => (
              <option key={k} value={k}>
                {label}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Étape" htmlFor="ff-step" required>
          <Select id="ff-step" value={v.step} disabled={!custom} onChange={(e) => setV({ ...v, step: e.target.value as (typeof STEPS)[number] })}>
            {STEPS.map((s) => (
              <option key={s} value={s}>
                {STEP_LABELS[s]}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Concerne" htmlFor="ff-applies" required>
          <Select id="ff-applies" value={v.applies_to} disabled={field?.locked} onChange={(e) => setV({ ...v, applies_to: e.target.value as "all" })}>
            {Object.entries(APPLIES).map(([k, label]) => (
              <option key={k} value={k}>
                {label}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Texte d'exemple" htmlFor="ff-ph">
          <Input id="ff-ph" value={v.placeholder} onChange={(e) => setV({ ...v, placeholder: e.target.value })} />
        </Field>
        <Field label="Aide affichée sous le champ" htmlFor="ff-help" className="sm:col-span-2">
          <Input id="ff-help" value={v.help_text} onChange={(e) => setV({ ...v, help_text: e.target.value })} />
        </Field>
        {v.type === "list" && custom && (
          <Field label="Choix proposés (un par ligne)" htmlFor="ff-opts" required className="sm:col-span-2">
            <Textarea id="ff-opts" rows={5} value={v.options} onChange={(e) => setV({ ...v, options: e.target.value })} placeholder={"Équipe du matin\nÉquipe d'après-midi\nÉquipe de nuit"} />
          </Field>
        )}
        {!field?.locked && (
          <div className="grid gap-3 rounded-2xl bg-sunken p-4 sm:col-span-2">
            <Switch checked={v.required} onChange={(b) => setV({ ...v, required: b })} label="Obligatoire" />
            <Switch checked={v.visible} onChange={(b) => setV({ ...v, visible: b })} label="Visible dans le formulaire" />
          </div>
        )}
      </div>
    </Modal>
  );
}
