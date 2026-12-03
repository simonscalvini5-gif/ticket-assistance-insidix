export type NavItem = {
  href: string;
  label: string;
  short: string;
  icon: "home" | "plus" | "inbox" | "dashboard" | "settings" | "indicators" | "cut";
  /** Chemins pour lesquels l'onglet est actif (par défaut : `href` et ses sous-pages) */
  prefixes?: string[];
  /** Chemins exclus de `prefixes` */
  exclude?: string[];
};

/**
 * Menu du haut : trois rubriques.
 *  - Tickets : la liste (Bureau Méthode) ou « mes tickets » (opérateurs) ; le Bureau Méthode y trouve
 *    aussi le dashboard et la saisie des indicateurs (onglets de la rubrique) ;
 *  - Découpe : pour tous ; le Bureau Méthode y trouve aussi appro, planning, stock et historique ;
 *  - Paramètres : tous les réglages du site, découpe comprise (Bureau Méthode et administrateurs).
 */
export function navItems(opts: { ticketsHref: string; settings: boolean }): NavItem[] {
  const items: NavItem[] = [
    {
      href: opts.ticketsHref,
      label: "Tickets",
      short: "Tickets",
      icon: opts.ticketsHref === "/accueil" ? "home" : "inbox",
      prefixes: ["/methode", "/accueil", "/tickets"],
      exclude: ["/methode/parametres"],
    },
    { href: "/decoupe", label: "Découpe", short: "Découpe", icon: "cut" },
  ];
  if (opts.settings) items.push({ href: "/methode/parametres", label: "Paramètres", short: "Paramètres", icon: "settings" });
  return items;
}
