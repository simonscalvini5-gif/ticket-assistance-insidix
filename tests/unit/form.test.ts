import { describe, expect, it } from "vitest";
import { activeSteps, emptyDraft, validateDraft, type FormField } from "@/lib/tickets/form";

function field(p: Partial<FormField>): FormField {
  return {
    id: p.key ?? "x",
    key: "x",
    label: "Champ",
    help_text: null,
    placeholder: null,
    type: "text",
    options: [],
    step: "description",
    applies_to: "all",
    position: 0,
    required: false,
    visible: true,
    is_system: false,
    locked: false,
    created_at: "",
    ...p,
  };
}

const fields = [
  field({ key: "title", label: "Titre court", is_system: true, locked: true, required: true }),
  field({ key: "description", label: "Que se passe-t-il ?", type: "textarea", is_system: true, required: true, applies_to: "probleme" }),
  field({ key: "suggestion_proposal", label: "Amélioration proposée", type: "textarea", is_system: true, required: true, applies_to: "suggestion" }),
  field({ key: "downtime_minutes", label: "Temps d'arrêt", type: "number", is_system: true, step: "impact", applies_to: "probleme" }),
  field({ key: "attachments", label: "Photos", type: "photo", is_system: true, step: "pieces_jointes" }),
  field({ key: "lot", label: "Numéro de lot", type: "text", required: true, step: "localisation" }),
];

describe("Trame du formulaire", () => {
  it("exige les champs obligatoires selon le type de demande", () => {
    const d = emptyDraft();
    const errs = validateDraft(fields, d, false, "description");
    expect(Object.keys(errs).sort()).toEqual(["description", "title"]);
    const errsSug = validateDraft(fields, d, true, "description");
    expect(Object.keys(errsSug).sort()).toEqual(["suggestion_proposal", "title"]);
  });
  it("valide les champs personnalisés", () => {
    const d = emptyDraft();
    expect(validateDraft(fields, d, false, "localisation")).toHaveProperty("lot");
    d.custom_fields.lot = "L-42";
    expect(validateDraft(fields, d, false, "localisation")).toEqual({});
  });
  it("refuse un titre trop court", () => {
    const d = { ...emptyDraft(), title: "ab", description: "ok" };
    expect(validateDraft(fields, d, false, "description").title).toMatch(/3 caractères/);
  });
  it("saute l'étape Impact pour une suggestion", () => {
    expect(activeSteps(fields, false)).toContain("impact");
    expect(activeSteps(fields, true)).not.toContain("impact");
  });
  it("un champ masqué n'est jamais obligatoire", () => {
    const hidden = fields.map((f) => (f.key === "description" ? { ...f, visible: false } : f));
    expect(validateDraft(hidden, { ...emptyDraft(), title: "Titre ok" }, false, "description")).toEqual({});
  });
});
