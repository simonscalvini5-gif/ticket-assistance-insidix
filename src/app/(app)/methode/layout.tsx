import type { ReactNode } from "react";
import { requireMethode } from "@/lib/auth";

/** Espace Méthode (tickets de tous, dashboards, indicateurs, paramètres) : Bureau Méthode et administrateurs uniquement. */
export default async function MethodeLayout({ children }: { children: ReactNode }) {
  await requireMethode();
  return children;
}
