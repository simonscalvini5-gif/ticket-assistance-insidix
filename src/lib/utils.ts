import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function fullName(p: { first_name?: string | null; last_name?: string | null; email?: string | null } | null | undefined) {
  if (!p) return "—";
  const name = `${p.first_name ?? ""} ${p.last_name ?? ""}`.trim();
  return name || p.email || "—";
}

export function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((s) => s[0]?.toUpperCase())
    .join("");
}

/** Couleur de texte lisible (noir/blanc) sur un fond hexadécimal. */
export function readableTextColor(hex: string) {
  const m = hex.replace("#", "").match(/^([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i);
  if (!m) return "#ffffff";
  const [r, g, b] = m.slice(1).map((v) => parseInt(v, 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return lum > 0.45 ? "#0f172a" : "#ffffff";
}

/**
 * Couleur « industrielle » : mélange une couleur saisie (souvent très saturée) avec un gris
 * neutre pour les grandes surfaces (graphiques). Les couleurs non hexadécimales sont rendues telles quelles.
 */
export function softenColor(color: string, amount = 0.25) {
  const m = color.replace("#", "").match(/^([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i);
  if (!m) return color;
  const grey = [0x7a, 0x82, 0x8e];
  return (
    "#" +
    m
      .slice(1)
      .map((v, i) => Math.round(parseInt(v, 16) * (1 - amount) + grey[i] * amount).toString(16).padStart(2, "0"))
      .join("")
  );
}

export function isUuid(v: string | null | undefined): v is string {
  return !!v && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
}

/** Message d'erreur lisible pour l'utilisateur à partir d'une erreur Supabase/Postgres. */
export function friendlyError(error: { message?: string; code?: string } | null | undefined, fallback = "Une erreur est survenue. Réessayez.") {
  if (!error) return fallback;
  const msg = error.message ?? "";
  if (error.code === "42501" || /row-level security/i.test(msg)) {
    return /row-level security/i.test(msg) ? "Vous n'avez pas les droits nécessaires pour cette action." : msg;
  }
  if (error.code === "23505") return "Cet élément existe déjà.";
  if (error.code === "23503") return "Cet élément est utilisé ailleurs : masquez-le plutôt que de le supprimer.";
  if (error.code === "23514") {
    if (/rejection_reason/.test(msg)) return "Le motif de rejet est obligatoire.";
    return "Une valeur saisie n'est pas valide.";
  }
  if (error.code === "P0001") return msg;
  return msg && /[àâéèêëîïôûùüç]/i.test(msg) ? msg : fallback;
}
