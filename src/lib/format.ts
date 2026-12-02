import { format, formatDistanceToNowStrict } from "date-fns";
import { fr } from "date-fns/locale";

/** Durée lisible : 45 min, 1 h 30, 2 j, 2 sem. */
/** Heure courante pour les composants serveur (rendus à chaque requête). */
export function nowMs() {
  return Date.now();
}

export function formatDuration(minutes: number | null | undefined): string {
  if (minutes == null || !Number.isFinite(minutes)) return "—";
  const m = Math.round(Math.abs(minutes));
  if (m < 60) return `${m} min`;
  if (m < 60 * 24) {
    const h = Math.floor(m / 60);
    const rest = m % 60;
    return rest ? `${h} h ${String(rest).padStart(2, "0")}` : `${h} h`;
  }
  if (m < 60 * 24 * 14 && m % (60 * 24 * 7) !== 0) {
    const d = m / (60 * 24);
    return `${Number.isInteger(d) ? d : d.toFixed(1).replace(".", ",")} j`;
  }
  const w = m / (60 * 24 * 7);
  return `${Number.isInteger(w) ? w : w.toFixed(1).replace(".", ",")} sem.`;
}

export function formatDate(value: string | Date | null | undefined, pattern = "d MMM yyyy") {
  if (!value) return "—";
  return format(new Date(value), pattern, { locale: fr });
}

export function formatDateTime(value: string | Date | null | undefined) {
  if (!value) return "—";
  return format(new Date(value), "d MMM yyyy 'à' HH:mm", { locale: fr });
}

export function formatRelative(value: string | Date | null | undefined) {
  if (!value) return "—";
  return `il y a ${formatDistanceToNowStrict(new Date(value), { locale: fr })}`;
}

export function minutesBetween(a: string | Date | null | undefined, b: string | Date | null | undefined) {
  if (!a || !b) return null;
  return (new Date(b).getTime() - new Date(a).getTime()) / 60_000;
}

export function formatNumber(n: number | null | undefined, digits = 0) {
  if (n == null || !Number.isFinite(n)) return "—";
  return n.toLocaleString("fr-FR", { maximumFractionDigits: digits, minimumFractionDigits: 0 });
}

export function formatBytes(bytes: number | null | undefined) {
  if (!bytes) return "";
  if (bytes < 1024) return `${bytes} o`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} Ko`;
  return `${(bytes / 1024 / 1024).toFixed(1).replace(".", ",")} Mo`;
}

/** Valeur pour un champ <input type="datetime-local"> (heure locale). */
export function toDateTimeLocal(value: Date | string | null | undefined) {
  if (!value) return "";
  const d = new Date(value);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
