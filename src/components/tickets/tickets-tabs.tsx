import { ClipboardList, Inbox, LayoutDashboard } from "lucide-react";
import { PillTabs, type PillTab } from "@/components/ui/pill-tabs";
import { can, type CurrentUser } from "@/lib/auth";

/** Onglets de la rubrique Tickets pour le Bureau Méthode et les administrateurs : liste, dashboard, saisie des indicateurs. */
export function TicketsTabs({ user }: { user: CurrentUser }) {
  const tabs: PillTab[] = [];
  if (can(user, "view_all_tickets")) tabs.push({ href: "/methode", label: "Tickets", icon: <Inbox />, exact: true });
  if (can(user, "view_dashboard")) tabs.push({ href: "/methode/dashboard", label: "Dashboard", icon: <LayoutDashboard /> });
  if (can(user, "manage_indicators")) tabs.push({ href: "/methode/indicateurs", label: "Indicateurs", icon: <ClipboardList /> });
  if (tabs.length < 2) return null;
  return <PillTabs label="Rubrique Tickets" tabs={tabs} />;
}
