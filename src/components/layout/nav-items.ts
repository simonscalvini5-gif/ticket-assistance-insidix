import type { Permission } from "@/lib/permissions";

export type NavItem = {
  href: string;
  label: string;
  short: string;
  icon: "home" | "plus" | "inbox" | "dashboard" | "settings" | "indicators" | "cut";
  permission?: Permission;
  exact?: boolean;
  desktopOnly?: boolean;
};

/** Navigation de l'espace Méthode (Bureau Méthode et administrateurs uniquement). */
export const NAV_ITEMS: NavItem[] = [
  { href: "/methode", label: "Tickets", short: "Tickets", icon: "inbox", permission: "view_all_tickets", exact: true },
  { href: "/methode/dashboard", label: "Dashboard", short: "Dashboard", icon: "dashboard", permission: "view_dashboard" },
  { href: "/methode/indicateurs", label: "Indicateurs", short: "Saisie", icon: "indicators", permission: "manage_indicators", desktopOnly: true },
  { href: "/decoupe", label: "Découpe", short: "Découpe", icon: "cut" },
  { href: "/methode/parametres", label: "Paramètres", short: "Réglages", icon: "settings", permission: "access_settings" },
];

/** Navigation des opérateurs : leurs tickets et l'outil de découpe. */
export const OPERATOR_NAV_ITEMS: NavItem[] = [
  { href: "/accueil", label: "Mes tickets", short: "Tickets", icon: "home" },
  { href: "/decoupe", label: "Découpe", short: "Découpe", icon: "cut" },
];
