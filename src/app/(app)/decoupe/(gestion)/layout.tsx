import type { ReactNode } from "react";
import { requireMethode } from "@/lib/auth";

/** Appro, planning, stock, historique et bons de commande : Bureau Méthode et administrateurs uniquement. */
export default async function DecoupeGestionLayout({ children }: { children: ReactNode }) {
  await requireMethode();
  return children;
}
