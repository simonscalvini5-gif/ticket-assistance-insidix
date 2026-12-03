import { newBarsBySection, type Bar, type CutParams } from "./optimise";

/** Paramètres de calcul : trait de scie et longueur d'une barre neuve de chaque section. */
export function cutParamsOf(settings: { barLength: number; kerf: number }, sections: { id: string; barLength: number }[]): CutParams {
  return { barLength: settings.barLength, kerf: settings.kerf, barLengths: Object.fromEntries(sections.map((s) => [s.id, s.barLength])) };
}

/** Plan affiché à l'atelier ; `kept` = numéros des restes gardés une fois la découpe validée. */
export type Plan = { ref: string; bars: Bar[]; kept: (number | null)[] | null };

/** Sections où les barres brutes en stock ne suffisent pas. */
export function missingBruts(bars: Bar[], bruts: Record<string, number>) {
  const need = newBarsBySection(bars);
  return Object.entries(need)
    .map(([sectionId, n]) => ({ sectionId, need: n, stock: bruts[sectionId] ?? 0 }))
    .filter((r) => r.need > r.stock);
}

/** Barres regroupées par section, dans l'ordre des sections (avec leur index dans le plan). */
export function groupBars(bars: Bar[], order: string[]) {
  return order
    .map((sectionId) => ({ sectionId, items: bars.map((b, i) => ({ b, i })).filter((x) => x.b.sectionId === sectionId) }))
    .filter((g) => g.items.length);
}
