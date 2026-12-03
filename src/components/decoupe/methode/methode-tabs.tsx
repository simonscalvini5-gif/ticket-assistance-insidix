import { CalendarDays, History, Package, Scissors, Settings, ShoppingCart } from "lucide-react";
import { PillTabs } from "../tabs";

export function MethodeTabs({ alerts }: { alerts?: number }) {
  return (
    <PillTabs
      label="Espace méthode"
      tabs={[
        { href: "/decoupe", label: "Atelier", icon: <Scissors />, exact: true },
        { href: "/decoupe/methode", label: "Commandes", icon: <ShoppingCart />, exact: true, badge: alerts },
        { href: "/decoupe/methode/planning", label: "Planning", icon: <CalendarDays /> },
        { href: "/decoupe/methode/stock", label: "Stock", icon: <Package /> },
        { href: "/decoupe/methode/historique", label: "Historique", icon: <History /> },
        { href: "/decoupe/methode/parametres", label: "Paramètres", icon: <Settings /> },
      ]}
    />
  );
}
