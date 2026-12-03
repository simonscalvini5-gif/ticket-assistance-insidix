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

/**
 * Navigation de l'espace Méthode (Bureau Méthode et administrateurs uniquement).
 * Les opérateurs n'ont pas de barre de navigation : leur accueil suffit.
 */
export const NAV_ITEMS: NavItem[] = [
  { href: "/methode", label: "Tickets", short: "Tickets", icon: "inbox", permission: "view_all_tickets", exact: true },
  { href: "/methode/dashboard", label: "Dashboard", short: "Dashboard", icon: "dashboard", permission: "view_dashboard" },
  { href: "/methode/indicateurs", label: "Indicateurs", short: "Saisie", icon: "indicators", permission: "manage_indicators", desktopOnly: true },
  { href: "/methode/parametres", label: "Paramètres", short: "Réglages", icon: "settings", permission: "access_settings" },
];
