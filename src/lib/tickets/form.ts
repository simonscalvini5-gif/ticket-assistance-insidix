import type { Database } from "@/lib/supabase/database.types";

export type FormField = Database["public"]["Tables"]["form_fields"]["Row"];
export type FieldType = Database["public"]["Enums"]["field_type"];
export type WizardStep = "type" | "criticite" | "localisation" | "description" | "impact" | "pieces_jointes";

export const STEP_LABELS: Record<WizardStep, string> = {
  type: "Type",
  criticite: "Criticité",
  localisation: "Localisation",
  description: "Description",
  impact: "Impact",
  pieces_jointes: "Photos & envoi",
};

export const FIELD_STEPS = ["localisation", "description", "impact", "pieces_jointes"] as const;

/** Colonnes natives du ticket pilotées par la trame. */
export const SYSTEM_FIELD_KEYS = [
  "workshop_id",
  "workstation_id",
  "machine_id",
  "version_id",
  "requesting_service_id",
  "part_reference",
  "title",
  "description",
  "started_at",
  "frequency",
  "attempted_actions",
  "suggestion_current",
  "suggestion_proposal",
  "suggestion_gains",
  "production_stopped",
  "downtime_minutes",
  "parts_impacted",
  "parts_scrapped",
  "people_impacted",
  "attachments",
] as const;
export type SystemFieldKey = (typeof SYSTEM_FIELD_KEYS)[number];

export const FIELD_TYPE_LABELS: Record<FieldType, string> = {
  text: "Texte court",
  textarea: "Texte long",
  list: "Liste de choix",
  number: "Nombre",
  date: "Date et heure",
  boolean: "Oui / Non",
  photo: "Photo",
};

export type ListOption = { value: string; label: string };

export function fieldOptions(field: Pick<FormField, "options">): ListOption[] {
  const raw = Array.isArray(field.options) ? field.options : [];
  return raw
    .map((o) => {
      if (typeof o === "string") return { value: o, label: o };
      if (o && typeof o === "object" && "value" in o) {
        const obj = o as { value: unknown; label?: unknown };
        return { value: String(obj.value), label: String(obj.label ?? obj.value) };
      }
      return null;
    })
    .filter((o): o is ListOption => !!o && o.value.length > 0);
}

/** Le champ s'applique-t-il au type de demande choisi ? */
export function isFieldApplicable(field: Pick<FormField, "applies_to" | "visible">, isSuggestion: boolean) {
  if (!field.visible) return false;
  if (field.applies_to === "all") return true;
  return field.applies_to === (isSuggestion ? "suggestion" : "probleme");
}

/** Brouillon de ticket tel que saisi dans l'assistant. */
export type TicketDraft = {
  request_type_id: string | null;
  criticality_id: string | null;
  workshop_id: string | null;
  workstation_id: string | null;
  machine_id: string | null;
  version_id: string | null;
  requesting_service_id: string | null;
  part_reference: string;
  title: string;
  description: string;
  started_at: string | null; // ISO
  frequency: string | null;
  attempted_actions: string;
  suggestion_current: string;
  suggestion_proposal: string;
  suggestion_gains: string[];
  suggestion_gain_details: string;
  production_stopped: boolean | null;
  downtime_minutes: number | null;
  parts_impacted: number | null;
  parts_scrapped: number | null;
  people_impacted: number | null;
  custom_fields: Record<string, string | number | boolean | null>;
  /** Nombre de fichiers par champ photo (pour vérifier les champs photo obligatoires). */
  file_counts: Record<string, number>;
};

export function emptyDraft(): TicketDraft {
  return {
    request_type_id: null,
    criticality_id: null,
    workshop_id: null,
    workstation_id: null,
    machine_id: null,
    version_id: null,
    requesting_service_id: null,
    part_reference: "",
    title: "",
    description: "",
    started_at: null,
    frequency: null,
    attempted_actions: "",
    suggestion_current: "",
    suggestion_proposal: "",
    suggestion_gains: [],
    suggestion_gain_details: "",
    production_stopped: null,
    downtime_minutes: null,
    parts_impacted: null,
    parts_scrapped: null,
    people_impacted: null,
    custom_fields: {},
    file_counts: {},
  };
}

export function isSystemField(key: string): key is SystemFieldKey {
  return (SYSTEM_FIELD_KEYS as readonly string[]).includes(key);
}

/** Valeur d'un champ dans le brouillon (natif ou personnalisé). */
export function fieldValue(draft: TicketDraft, field: Pick<FormField, "key" | "type">): unknown {
  if (field.type === "photo") return draft.file_counts[field.key] ?? 0;
  if (isSystemField(field.key)) return (draft as unknown as Record<string, unknown>)[field.key];
  return draft.custom_fields[field.key];
}

export function isFilled(value: unknown, type: FieldType): boolean {
  if (type === "photo") return typeof value === "number" && value > 0;
  if (type === "boolean") return value === true || value === false;
  if (type === "number") return typeof value === "number" && Number.isFinite(value);
  if (Array.isArray(value)) return value.length > 0;
  if (typeof value === "string") return value.trim().length > 0;
  return value != null;
}

/** Vérifie les champs obligatoires d'une étape (ou de toutes). Renvoie { clé: message }. */
export function validateDraft(
  fields: FormField[],
  draft: TicketDraft,
  isSuggestion: boolean,
  step?: (typeof FIELD_STEPS)[number],
): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const f of fields) {
    if (step && f.step !== step) continue;
    if (!isFieldApplicable(f, isSuggestion)) continue;
    const value = fieldValue(draft, f);
    if ((f.required || f.locked) && !isFilled(value, f.type)) {
      errors[f.key] = f.type === "photo" ? "Ajoutez au moins une photo." : `« ${f.label} » est obligatoire.`;
      continue;
    }
    if (f.key === "title" && typeof value === "string" && value.trim().length > 0 && value.trim().length < 3) {
      errors[f.key] = "Le titre doit faire au moins 3 caractères.";
    }
    if (f.type === "number" && value != null && typeof value === "number" && value < 0) {
      errors[f.key] = "La valeur doit être positive.";
    }
  }
  return errors;
}

/** Étapes réellement affichées (une étape sans champ applicable est sautée). */
export function activeSteps(fields: FormField[], isSuggestion: boolean): WizardStep[] {
  const steps: WizardStep[] = ["type", "criticite"];
  for (const s of FIELD_STEPS) {
    const hasFields = fields.some((f) => f.step === s && isFieldApplicable(f, isSuggestion));
    if (hasFields || s === "pieces_jointes") steps.push(s);
  }
  return steps;
}
