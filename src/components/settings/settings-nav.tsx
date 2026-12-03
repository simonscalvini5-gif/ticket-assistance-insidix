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
    <nav aria-label="Paramètres" className="scroll-thin -mx-4 flex gap-1 overflow-x-auto px-4 pb-2 lg:mx-0 lg:flex-col lg:gap-0 lg:overflow-visible lg:border-l lg:border-line lg:px-0 lg:pb-0">
      {SETTINGS_SECTIONS.map((s) => {
        const href = `/methode/parametres/${s.href}`;
        const active = pathname.startsWith(href);
        return (
          <Link
            key={s.href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "relative flex shrink-0 items-center gap-3 rounded-sm border px-3 py-2 text-[13.5px] font-medium transition-colors lg:-ml-px lg:rounded-none lg:border-0 lg:border-l-2 lg:py-2.5 lg:pl-4",
              active ? "border-fg bg-fg text-bg lg:border-[var(--primary)] lg:bg-transparent lg:text-fg" : "border-line text-muted hover:text-fg lg:border-transparent",
            )}
          >
            <s.icon className="size-4 shrink-0" strokeWidth={1.75} />
            <span className="whitespace-nowrap">
              {s.label}
              <span className="hidden font-mono text-[10.5px] font-normal text-subtle lg:block">{s.hint}</span>
            </span>
          </Link>
        );
      })}
    </nav>
  );
}
