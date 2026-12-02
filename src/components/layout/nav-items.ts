import type { Permission } from "@/lib/permissions";

export type NavItem = {
  href: string;
  label: string;
  short: string;
  icon: "home" | "plus" | "inbox" | "dashboard" | "settings" | "indicators";
  permission?: Permission;
  exact?: boolean;
  desktopOnly?: boolean;
};

export const NAV_ITEMS: NavItem[] = [
  { href: "/accueil", label: "Accueil", short: "Accueil", icon: "home", exact: true },
  { href: "/tickets/nouveau", label: "Créer un ticket", short: "Créer", icon: "plus", permission: "create_ticket" },
  { href: "/methode", label: "Bureau Méthode", short: "Tickets", icon: "inbox", permission: "view_all_tickets", exact: true },
  { href: "/methode/dashboard", label: "Dashboard", short: "Dashboard", icon: "dashboard", permission: "view_dashboard" },
  { href: "/methode/indicateurs", label: "Indicateurs", short: "Saisie", icon: "indicators", permission: "manage_indicators", desktopOnly: true },
  { href: "/methode/parametres", label: "Paramètres", short: "Réglages", icon: "settings", permission: "access_settings" },
];
