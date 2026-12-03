"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Database, Gauge, LayoutDashboard, ListChecks, Mail, Palette, ScrollText, ShieldCheck, Target, Users } from "lucide-react";
import { cn } from "@/lib/utils";

export const SETTINGS_SECTIONS = [
  { href: "utilisateurs", label: "Utilisateurs", icon: Users, hint: "Comptes, rôles, invitations" },
  { href: "roles", label: "Rôles et droits", icon: ShieldCheck, hint: "Droits par rôle" },
  { href: "listes", label: "Listes de l'atelier", icon: ListChecks, hint: "Ateliers, postes, machines, types" },
  { href: "criticite", label: "Criticité et délais", icon: Gauge, hint: "Niveaux et délais cibles" },
  { href: "formulaire", label: "Formulaire de ticket", icon: ScrollText, hint: "Champs de la trame" },
  { href: "emails", label: "E-mails et notifications", icon: Mail, hint: "Destinataires, contacts, modèles" },
  { href: "apparence", label: "Apparence", icon: Palette, hint: "Logo, nom, couleur" },
  { href: "indicateurs", label: "Indicateurs Méthodes", icon: Target, hint: "Objectifs, seuils, listes" },
  { href: "dashboard", label: "Dashboard tickets", icon: LayoutDashboard, hint: "KPI, graphiques, objectifs" },
  { href: "donnees", label: "Données", icon: Database, hint: "Export, archivage, journal" },
] as const;

export function SettingsNav() {
  const pathname = usePathname();
  return (
    <nav aria-label="Paramètres" className="scroll-thin -mx-4 flex gap-1.5 overflow-x-auto px-4 pb-2 lg:glass lg:mx-0 lg:flex-col lg:gap-1 lg:overflow-visible lg:rounded-2xl lg:p-2">
      {SETTINGS_SECTIONS.map((s) => {
        const href = `/methode/parametres/${s.href}`;
        const active = pathname.startsWith(href);
        return (
          <Link
            key={s.href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "relative flex shrink-0 items-center gap-3 rounded-full border px-3.5 py-2 text-[14px] font-medium transition-all lg:rounded-xl lg:border-0 lg:px-3 lg:py-2.5",
              active
                ? "border-transparent bg-primary text-white shadow-[0_6px_16px_color-mix(in_oklab,var(--primary)_28%,transparent)]"
                : "border-line bg-surface text-muted hover:text-fg lg:bg-transparent lg:hover:bg-sunken",
            )}
          >
            <span className={cn("grid size-8 shrink-0 place-items-center rounded-lg transition-colors max-lg:hidden", active ? "bg-white/15" : "bg-primary/[0.07] text-brand")}>
              <s.icon className="size-4" strokeWidth={1.75} />
            </span>
            <s.icon className="size-4 shrink-0 lg:hidden" strokeWidth={1.75} />
            <span className="whitespace-nowrap">
              {s.label}
              <span className={cn("hidden text-[12px] font-normal lg:block", active ? "text-white/70" : "text-subtle")}>{s.hint}</span>
            </span>
          </Link>
        );
      })}
    </nav>
  );
}
