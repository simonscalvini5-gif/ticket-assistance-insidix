import { CalendarDays, History, Package, ShoppingCart } from "lucide-react";
import { PillTabs, type PillTab } from "@/components/ui/pill-tabs";
import { familyPath } from "@/lib/decoupe/labels";
import { GoulotteIcon, ProfileIcon } from "./family-icons";

/**
 * Onglets de la rubrique Découpe : les deux ateliers (pour tous), puis, séparés par un trait,
 * appro, planning, stock et historique (Bureau Méthode et administrateurs).
 */
export function DecoupeTabs({ methode, alerts }: { methode: boolean; alerts?: number }) {
  const tabs: PillTab[] = [
    { href: familyPath("goulotte"), label: "Goulottes", icon: <GoulotteIcon /> },
    { href: familyPath("profile"), label: "Profilés", icon: <ProfileIcon /> },
  ];
  if (methode) {
    tabs.push(
      { href: "/decoupe/appro", label: "Appro", icon: <ShoppingCart />, badge: alerts, divider: true },
      { href: "/decoupe/planning", label: "Planning", icon: <CalendarDays /> },
      { href: "/decoupe/stock", label: "Stock", icon: <Package /> },
      { href: "/decoupe/historique", label: "Historique", icon: <History /> },
    );
  }
  return <PillTabs label="Découpe" tabs={tabs} />;
}
