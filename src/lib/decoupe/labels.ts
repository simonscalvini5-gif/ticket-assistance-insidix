/** Libellés et visuels partagés de la partie Découpe. */

export const FAMILY_LABELS = { profile: "Profilés Elcom", goulotte: "Goulottes" } as const;

/** Adresse de l'atelier de chaque famille, et cookie qui retient le dernier atelier ouvert. */
export const familyPath = (family: "profile" | "goulotte") => (family === "goulotte" ? "/decoupe/goulottes" : "/decoupe/profiles");
export const FAMILY_COOKIE = "tdm-decoupe";

/** « Goulotte 40x60 » → « 40x60 » */
export const shortName = (name: string) => name.replace(/^Goulotte\s+/i, "");

/** Nom d'une barre neuve selon la famille. */
export const newBarLabel = (family: "profile" | "goulotte") => (family === "goulotte" ? "Goulotte neuve" : "Barre neuve");

const PHOTOS = new Set(["40x40", "40x60", "40x80", "60x60", "60x80"]);

/** Photo détourée d'une goulotte (si disponible). */
export function sectionPhoto(name: string, family: "profile" | "goulotte") {
  if (family !== "goulotte") return null;
  const key = shortName(name).toLowerCase();
  return PHOTOS.has(key) ? `/img/decoupe/goulotte-${key}.webp` : null;
}

export const machinePhoto = (image: "cp3" | "cp3xl") => (image === "cp3xl" ? "/img/machine-compact3-xl.webp" : "/img/machine-compact3.webp");

/** Visuel d'une machine : photo importée, sinon visuel CP3 / CP3 XL. */
export const machineImage = (m: { image: "cp3" | "cp3xl"; photoUrl?: string | null }) => m.photoUrl || machinePhoto(m.image);

export const formatMm = (n: number) => `${n.toLocaleString("fr-FR")} mm`;

export const formatEuro = (n: number) => n.toLocaleString("fr-FR", { style: "currency", currency: "EUR" });
