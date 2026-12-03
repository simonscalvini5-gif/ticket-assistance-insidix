import { Lock, Scissors } from "lucide-react";
import { PillTabs } from "./tabs";

/** Atelier / Espace méthode (onglets visibles du Bureau Méthode et des administrateurs uniquement). */
export function DecoupeTabs({ alerts }: { alerts?: number }) {
  return (
    <PillTabs
      label="Découpe"
      tabs={[
        { href: "/decoupe", label: "Atelier", icon: <Scissors />, exact: true },
        { href: "/decoupe/methode", label: "Espace méthode", icon: <Lock />, badge: alerts },
      ]}
    />
  );
}
