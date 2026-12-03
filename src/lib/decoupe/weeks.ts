/** Semaines ISO « AAAA-Wnn » (lundi au dimanche), format triable. */

export function isoWeek(d: Date) {
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const day = t.getUTCDay() || 7;
  t.setUTCDate(t.getUTCDate() + 4 - day);
  const y = t.getUTCFullYear();
  const w = Math.ceil(((t.getTime() - Date.UTC(y, 0, 1)) / 86400000 + 1) / 7);
  return `${y}-W${w < 10 ? "0" : ""}${w}`;
}

export const isValidWeek = (w: string) => /^\d{4}-W\d{2}$/.test(w);

/** Lundi (UTC) d'une semaine ISO. */
export function weekMonday(wk: string) {
  const y = Number(wk.slice(0, 4));
  const w = Number(wk.slice(6));
  const jan4 = new Date(Date.UTC(y, 0, 4));
  const m = new Date(jan4);
  m.setUTCDate(jan4.getUTCDate() - ((jan4.getUTCDay() || 7) - 1) + (w - 1) * 7);
  return m;
}

export function addWeeks(wk: string, n: number) {
  const m = weekMonday(wk);
  m.setUTCDate(m.getUTCDate() + n * 7 + 3);
  return isoWeek(new Date(m.getUTCFullYear(), m.getUTCMonth(), m.getUTCDate()));
}

/** « S12 2026 » */
export const weekLabel = (wk: string) => `S${Number(wk.slice(6))} ${wk.slice(0, 4)}`;

/** « lun. 16 mars » */
export function weekMondayLabel(wk: string) {
  return weekMonday(wk).toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
}

/** Date AAAA-MM-JJ du lundi d'une semaine. */
export const weekMondayIso = (wk: string) => weekMonday(wk).toISOString().slice(0, 10);
