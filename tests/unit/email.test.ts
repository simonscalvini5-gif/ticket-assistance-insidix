import { describe, expect, it } from "vitest";
import { renderTemplate, textToHtml } from "@/lib/email/render";

describe("Modèles d'e-mails", () => {
  it("remplace les variables connues et garde les inconnues", () => {
    expect(renderTemplate("[{CRITICITE}] {numero} – {titre} {inconnue}", { CRITICITE: "CRITIQUE", numero: "TDM-2026-0042", titre: "Panne presse 3" })).toBe(
      "[CRITIQUE] TDM-2026-0042 – Panne presse 3 {inconnue}",
    );
  });
  it("échappe le HTML et rend les liens cliquables", () => {
    const html = textToHtml("Bonjour <script>\n\nVoir https://exemple.fr/t/1.");
    expect(html).not.toContain("<script>");
    expect(html).toContain('<a href="https://exemple.fr/t/1"');
    expect(html.match(/<p/g)).toHaveLength(2);
  });
});
