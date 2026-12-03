"use client";

import { usePathname } from "next/navigation";

const PAGES: { path: string; eyebrow: string; title: string; description: string }[] = [
  {
    path: "/decoupe/goulottes",
    eyebrow: "Atelier · Découpe",
    title: "Découpe goulottes",
    description: "Trouvez une chute, découpez une machine ou des longueurs sur mesure : les chutes du stock passent toujours en premier.",
  },
  {
    path: "/decoupe/profiles",
    eyebrow: "Atelier · Découpe",
    title: "Découpe profilés",
    description: "Profilés Elcom : trouvez une chute, découpez une machine ou des longueurs sur mesure. Les chutes du stock passent toujours en premier.",
  },
  { path: "/decoupe/appro", eyebrow: "Découpe · Bureau Méthode", title: "Appro", description: "Barres à commander, bons de commande et réceptions." },
  { path: "/decoupe/planning", eyebrow: "Découpe · Bureau Méthode", title: "Planning", description: "Machines prévues semaine par semaine, et barres à commander à temps." },
  { path: "/decoupe/stock", eyebrow: "Découpe · Bureau Méthode", title: "Stock", description: "Barres neuves, chutes numérotées et derniers mouvements." },
  { path: "/decoupe/historique", eyebrow: "Découpe · Bureau Méthode", title: "Historique", description: "Toutes les découpes et erreurs de coupe, avec annulation." },
  { path: "/decoupe/bons", eyebrow: "Découpe · Bureau Méthode", title: "Bon de commande", description: "Prêt à imprimer ou à enregistrer en PDF." },
];

/** Surtitre, titre et description du bandeau selon la page de la rubrique Découpe. */
export function DecoupeHeaderText({ part }: { part: "eyebrow" | "title" | "description" }) {
  const pathname = usePathname();
  const page = PAGES.find((p) => pathname === p.path || pathname.startsWith(p.path + "/")) ?? { eyebrow: "Atelier", title: "Découpe", description: "" };
  return <>{page[part]}</>;
}
