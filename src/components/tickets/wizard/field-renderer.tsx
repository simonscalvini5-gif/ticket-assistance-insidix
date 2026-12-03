"use client";

import { Clock } from "lucide-react";
import { Field, Input, Textarea } from "@/components/ui/form";
import { toDateTimeLocal } from "@/lib/format";
import { fieldOptions, isSystemField, type FormField, type TicketDraft } from "@/lib/tickets/form";
import { FREQUENCY_LABELS, GAIN_LABELS } from "@/lib/tickets/status";
import type { LocalFile } from "@/lib/tickets/upload";
import { ChipPicker, NumberStepper, YesNo } from "./inputs";
import { PhotoPicker } from "./photo-picker";

export type WizardLists = {
  versions: { id: string; label: string }[];
  services: { id: string; label: string }[];
  workshops: { id: string; name: string }[];
  workstations: { id: string; name: string; workshop_id: string | null }[];
  machines: { id: string; name: string; workstation_id: string | null }[];
};

type Props = {
  field: FormField;
  draft: TicketDraft;
  update: (patch: Partial<TicketDraft>) => void;
  error?: string;
  lists: WizardLists;
  files: LocalFile[];
  setFiles: (files: LocalFile[]) => void;
};

/** Affiche un champ de la trame (champ natif avec un rendu dédié, ou champ personnalisé). */
export function FieldRenderer({ field, draft, update, error, lists, files, setFiles }: Props) {
  const id = `f-${field.key}`;
  const required = field.required || field.locked;
  const wrap = (children: React.ReactNode, hint = field.help_text) => (
    <Field label={field.label} htmlFor={id} required={required} hint={hint ?? undefined} error={error}>
      {children}
    </Field>
  );

  if (isSystemField(field.key)) {
    switch (field.key) {
      case "workshop_id":
        return wrap(
          <ChipPicker
            ariaLabel={field.label}
            options={lists.workshops.map((w) => ({ value: w.id, label: w.name }))}
            value={draft.workshop_id}
            allowNone={!required}
            onChange={(v) => {
              const workshop = (v as string | null) ?? null;
              const ws = lists.workstations.find((s) => s.id === draft.workstation_id);
              const keepStation = ws && (!ws.workshop_id || ws.workshop_id === workshop);
              update({
                workshop_id: workshop,
                workstation_id: keepStation ? draft.workstation_id : null,
                machine_id: keepStation ? draft.machine_id : null,
              });
            }}
          />,
        );
      case "workstation_id": {
        const stations = lists.workstations.filter((s) => !draft.workshop_id || !s.workshop_id || s.workshop_id === draft.workshop_id);
        if (stations.length === 0) return null;
        return wrap(
          <ChipPicker
            ariaLabel={field.label}
            options={stations.map((s) => ({ value: s.id, label: s.name }))}
            value={draft.workstation_id}
            allowNone={!required}
            onChange={(v) => {
              const station = (v as string | null) ?? null;
              const m = lists.machines.find((x) => x.id === draft.machine_id);
              update({ workstation_id: station, machine_id: m && (!m.workstation_id || m.workstation_id === station) ? draft.machine_id : null });
            }}
          />,
        );
      }
      case "machine_id": {
        const stationIds = draft.workstation_id
          ? [draft.workstation_id]
          : lists.workstations.filter((s) => !draft.workshop_id || !s.workshop_id || s.workshop_id === draft.workshop_id).map((s) => s.id);
        const machines = lists.machines.filter((m) => !m.workstation_id || stationIds.includes(m.workstation_id));
        if (machines.length === 0) return null;
        return wrap(
          <ChipPicker
            ariaLabel={field.label}
            options={machines.map((m) => ({ value: m.id, label: m.name }))}
            value={draft.machine_id}
            allowNone={!required}
            onChange={(v) => update({ machine_id: (v as string | null) ?? null })}
          />,
        );
      }
      case "version_id":
        if (lists.versions.length === 0) return null;
        return wrap(
          <ChipPicker
            ariaLabel={field.label}
            columns="grid-cols-3 sm:grid-cols-4 lg:grid-cols-6"
            options={lists.versions.map((v) => ({ value: v.id, label: v.label }))}
            value={draft.version_id}
            allowNone={!required}
            noneLabel="Je ne sais pas"
            onChange={(v) => update({ version_id: (v as string | null) ?? null })}
          />,
        );
      case "requesting_service_id":
        if (lists.services.length === 0) return null;
        return wrap(
          <ChipPicker
            ariaLabel={field.label}
            columns="grid-cols-2 sm:grid-cols-3"
            options={lists.services.map((v) => ({ value: v.id, label: v.label }))}
            value={draft.requesting_service_id}
            allowNone={!required}
            noneLabel="Non précisé"
            onChange={(v) => update({ requesting_service_id: (v as string | null) ?? null })}
          />,
        );
      case "title":
        return wrap(
          <div className="relative">
            <Input
              id={id}
              value={draft.title}
              maxLength={120}
              placeholder={field.placeholder ?? ""}
              aria-invalid={!!error || undefined}
              onChange={(e) => update({ title: e.target.value })}
              className="h-12 pr-16 text-base font-medium"
              autoComplete="off"
            />
            <span className="tabular pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 font-mono text-[11px] text-subtle">{draft.title.length}/120</span>
          </div>,
        );
      case "part_reference":
        return wrap(
          <Input id={id} value={draft.part_reference} maxLength={120} placeholder={field.placeholder ?? ""} onChange={(e) => update({ part_reference: e.target.value })} />,
        );
      case "description":
      case "attempted_actions":
      case "suggestion_current":
      case "suggestion_proposal":
        return wrap(
          <Textarea
            id={id}
            rows={field.key === "description" || field.key === "suggestion_proposal" ? 5 : 3}
            maxLength={5000}
            value={draft[field.key]}
            placeholder={field.placeholder ?? ""}
            aria-invalid={!!error || undefined}
            onChange={(e) => update({ [field.key]: e.target.value } as Partial<TicketDraft>)}
          />,
        );
      case "started_at":
        return wrap(
          <div className="space-y-2.5">
            <Input
              id={id}
              type="datetime-local"
              value={toDateTimeLocal(draft.started_at)}
              max={toDateTimeLocal(new Date())}
              onChange={(e) => update({ started_at: e.target.value ? new Date(e.target.value).toISOString() : null })}
            />
            <div className="flex flex-wrap gap-2">
              {[
                { label: "Maintenant", min: 0 },
                { label: "Il y a 30 min", min: 30 },
                { label: "Il y a 1 h", min: 60 },
                { label: "Il y a 4 h", min: 240 },
              ].map((q) => (
                <button
                  key={q.label}
                  type="button"
                  onClick={() => update({ started_at: new Date(Date.now() - q.min * 60_000).toISOString() })}
                  className="inline-flex h-9 items-center gap-1.5 rounded-sm border border-line bg-surface px-3 text-[13px] text-muted transition-colors hover:border-line-strong hover:text-fg"
                >
                  <Clock className="size-3.5" strokeWidth={1.75} /> {q.label}
                </button>
              ))}
            </div>
          </div>,
        );
      case "frequency":
        return wrap(
          <ChipPicker
            ariaLabel={field.label}
            columns="grid-cols-2 sm:grid-cols-4"
            options={Object.entries(FREQUENCY_LABELS).map(([value, label]) => ({ value, label }))}
            value={draft.frequency}
            allowNone={false}
            onChange={(v) => update({ frequency: (v as string) ?? null })}
          />,
        );
      case "suggestion_gains":
        return wrap(
          <div className="space-y-3">
            <ChipPicker
              ariaLabel={field.label}
              multiple
              columns="grid-cols-2 sm:grid-cols-4"
              options={Object.entries(GAIN_LABELS).map(([value, label]) => ({ value, label }))}
              value={draft.suggestion_gains}
              onChange={(v) => update({ suggestion_gains: (v as string[]) ?? [] })}
            />
            <Textarea
              rows={2}
              maxLength={1000}
              value={draft.suggestion_gain_details}
              placeholder="Précisez si possible (ex. : 10 min gagnées par changement de série)"
              onChange={(e) => update({ suggestion_gain_details: e.target.value })}
            />
          </div>,
        );
      case "production_stopped":
        return wrap(<YesNo value={draft.production_stopped} onChange={(v) => update({ production_stopped: v })} />);
      case "downtime_minutes":
        return wrap(
          <NumberStepper id={id} value={draft.downtime_minutes} step={5} unit="min" quick={[15, 30, 60, 120, 240]} onChange={(v) => update({ downtime_minutes: v })} invalid={!!error} />,
        );
      case "parts_impacted":
      case "parts_scrapped":
      case "people_impacted":
        return wrap(<NumberStepper id={id} value={draft[field.key]} onChange={(v) => update({ [field.key]: v } as Partial<TicketDraft>)} invalid={!!error} />);
      case "attachments":
        return wrap(<PhotoPicker files={files} onChange={setFiles} />, field.help_text);
    }
  }

  // Champs personnalisés
  const value = draft.custom_fields[field.key];
  const setValue = (v: string | number | boolean | null) => update({ custom_fields: { ...draft.custom_fields, [field.key]: v } });

  switch (field.type) {
    case "text":
      return wrap(<Input id={id} value={(value as string) ?? ""} maxLength={500} placeholder={field.placeholder ?? ""} aria-invalid={!!error || undefined} onChange={(e) => setValue(e.target.value)} />);
    case "textarea":
      return wrap(<Textarea id={id} rows={3} value={(value as string) ?? ""} placeholder={field.placeholder ?? ""} aria-invalid={!!error || undefined} onChange={(e) => setValue(e.target.value)} />);
    case "number":
      return wrap(<NumberStepper id={id} value={typeof value === "number" ? value : null} onChange={setValue} invalid={!!error} />);
    case "date":
      return wrap(
        <Input
          id={id}
          type="datetime-local"
          value={toDateTimeLocal(value as string)}
          onChange={(e) => setValue(e.target.value ? new Date(e.target.value).toISOString() : null)}
        />,
      );
    case "boolean":
      return wrap(<YesNo value={typeof value === "boolean" ? value : null} onChange={setValue} yesTone="brand" />);
    case "list":
      return wrap(
        <ChipPicker ariaLabel={field.label} options={fieldOptions(field)} value={(value as string) ?? null} allowNone={!required} onChange={(v) => setValue((v as string) ?? null)} />,
      );
    case "photo":
      return wrap(<PhotoPicker files={files} onChange={setFiles} />);
  }
  return null;
}
