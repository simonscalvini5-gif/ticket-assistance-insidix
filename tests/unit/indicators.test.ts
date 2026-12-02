import { describe, expect, it } from "vitest";
import { attainment, computeDashboard, docStatus, evaluate, networkDays, processingDays, type DocRow } from "@/lib/indicators/compute";
import { DEFAULT_INDICATOR_SETTINGS, objectiveText } from "@/lib/indicators/definitions";

const settings = { ...DEFAULT_INDICATOR_SETTINGS, year: 2026 };
const machines = [
  { id: "cp2", label: "CP2" },
  { id: "mb", label: "Machine B" },
];
const versions = [
  { id: "a", label: "A" },
  { id: "v2", label: "V2" },
];
const anomalyCauses = [
  { id: "nom", label: "Nomenclature" },
  { id: "gam", label: "Gamme de montage" },
  { id: "aut", label: "Autre" },
];
const ncCauses = [
  { id: "c1", label: "Gamme de montage" },
  { id: "c2", label: "Nomenclature" },
];

// Données du classeur fourni : 9 documents CP2 / A prévus le 25/11/2026, disponibles le 31/08/2026 ; 1 contrôle de 9 dossiers
const excelDocs: DocRow[] = Array.from({ length: 9 }, () => ({ machine_id: "cp2", version_id: "a", planned_date: "2026-11-25", available_date: "2026-08-31" }));
const excelControls = [{ machine_id: "cp2", version_id: "a", controlled: 9, anomalies_total: 0, anomalies: {} }];

describe("Indicateurs Méthodes — reprise du classeur", () => {
  const dash = computeDashboard({
    docs: excelDocs,
    controls: excelControls,
    requests: [],
    ncs: [],
    settings,
    filters: { machineId: null, versionId: null, year: 2026, month: 10 },
    today: "2026-12-02",
    machines,
    versions,
    anomalyCauses,
    ncCauses,
  });
  const card = (k: string) => dash.cards.find((c) => c.key === k)!;

  it("reproduit les valeurs du tableau de bord Excel (octobre 2026)", () => {
    expect(card("delai_respect")).toMatchObject({ value: 100, status: "cible", detail: "0 / 9 en retard" });
    expect(card("qualite_anomalies")).toMatchObject({ value: 0, status: "cible", detail: "0 / 9 en anomalie" });
    expect(card("reactivite_delai")).toMatchObject({ value: null, status: "sans_donnees", detail: "Pas de comparaison M-1" });
    expect(card("reactivite_attente")).toMatchObject({ value: 0, status: "cible", detail: "► Stable vs M-1" });
    expect(card("nc_delai").status).toBe("sans_donnees");
    expect(card("nc_volume")).toMatchObject({ value: 0, status: "cible" });
    expect(card("nc_ratio").status).toBe("sans_donnees");
    expect(dash.synthesis).toMatchObject({ measured: 4, cible: 4, vigilance: 0, hors_cible: 0, sans_donnees: 3 });
  });

  it("textes d'objectif identiques au classeur", () => {
    expect(objectiveText("%", settings.items.delai_respect)).toBe("Objectif ≥ 95 %   ·   Alerte < 90 %");
    expect(objectiveText("jours", settings.items.reactivite_delai)).toBe("Objectif ≤ 5 j   ·   Alerte > 10 j");
  });

  it("matrice machine × version", () => {
    const cp2 = dash.matrix.find((m) => m.machine.id === "cp2")!;
    expect(cp2.cells[0].delai.rate).toBe(100);
    expect(cp2.cells[1].delai.due).toBe(0);
    expect(cp2.qualite.controlled).toBe(9);
  });
});

describe("Règles de calcul", () => {
  it("statut d'un document", () => {
    expect(docStatus({ planned_date: "2026-11-25", available_date: "2026-11-26" }, "2026-12-01")).toEqual({ status: "en_retard", lateDays: 1 });
    expect(docStatus({ planned_date: "2026-11-25", available_date: null }, "2026-12-01")).toEqual({ status: "en_retard", lateDays: 6 });
    expect(docStatus({ planned_date: "2026-12-25", available_date: null }, "2026-12-01").status).toBe("a_venir");
  });

  it("statuts cible / vigilance / hors cible selon le sens", () => {
    expect(evaluate(96, settings.items.delai_respect)).toBe("cible");
    expect(evaluate(92, settings.items.delai_respect)).toBe("vigilance");
    expect(evaluate(80, settings.items.delai_respect)).toBe("hors_cible");
    expect(evaluate(4, settings.items.qualite_anomalies)).toBe("vigilance");
    expect(evaluate(null, settings.items.nc_ratio)).toBe("sans_donnees");
    expect(attainment(10, settings.items.reactivite_delai)).toBe(0.5);
  });

  it("délais calendaires et ouvrés (NETWORKDAYS − 1)", () => {
    // vendredi 4 → lundi 7 décembre 2026
    expect(processingDays("2026-12-04", "2026-12-07", "calendaires")).toBe(3);
    expect(processingDays("2026-12-04", "2026-12-07", "ouvres")).toBe(1);
    expect(networkDays("2026-12-01", "2026-12-31")).toBe(23);
  });

  it("réactivité et NC mensuelles, avec comparaison M-1 et filtre machine", () => {
    const dash = computeDashboard({
      docs: [],
      controls: [],
      requests: [
        { requested_on: "2026-09-28", closed_on: "2026-10-02" }, // clôturée en octobre (4 j)
        { requested_on: "2026-10-05", closed_on: "2026-10-11" }, // clôturée en octobre (6 j)
        { requested_on: "2026-10-20", closed_on: null }, // en attente fin octobre
        { requested_on: "2026-09-01", closed_on: null }, // en attente fin septembre et octobre
      ],
      ncs: [
        { machine_id: "cp2", version_id: "a", cause_id: "c1", created_on: "2026-10-01", closed_on: "2026-10-16" },
        { machine_id: "cp2", version_id: "a", cause_id: "c1", created_on: "2026-10-10", closed_on: null },
        { machine_id: "mb", version_id: "a", cause_id: "c2", created_on: "2026-10-12", closed_on: null },
      ],
      settings,
      filters: { machineId: "cp2", versionId: null, year: 2026, month: 10 },
      today: "2026-12-02",
      machines,
      versions,
      anomalyCauses,
      ncCauses,
    });
    const card = (k: string) => dash.cards.find((c) => c.key === k)!;
    expect(card("reactivite_delai").value).toBe(5);
    expect(card("reactivite_attente")).toMatchObject({ value: 2, previous: 2, detail: "► Stable vs M-1" });
    expect(card("nc_delai").value).toBe(15);
    expect(card("nc_volume").value).toBe(1); // filtre CP2 : la NC de la machine B est exclue
    expect(card("nc_ratio")).toMatchObject({ value: 50, status: "hors_cible" });
    expect(dash.paretoNc[0]).toMatchObject({ label: "Gamme de montage", value: 2, cumulative: 100 });
  });
});
