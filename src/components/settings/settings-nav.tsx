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
    <nav aria-label="Paramètres" className="scroll-thin -mx-4 flex gap-2 overflow-x-auto px-4 pb-2 lg:mx-0 lg:flex-col lg:gap-1 lg:overflow-visible lg:px-0">
      {SETTINGS_SECTIONS.map((s) => {
        const href = `/methode/parametres/${s.href}`;
        const active = pathname.startsWith(href);
        return (
          <Link
            key={s.href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex shrink-0 items-center gap-3 rounded-2xl px-3.5 py-2.5 text-sm font-semibold transition lg:py-3",
              active ? "bg-brand text-white shadow-[0_10px_24px_-12px_var(--brand)]" : "glass text-muted hover:text-fg lg:bg-transparent lg:shadow-none lg:[border-color:transparent] lg:hover:bg-fg/5",
            )}
          >
            <s.icon className="size-5 shrink-0" />
            <span className="whitespace-nowrap">
              {s.label}
              <span className={cn("hidden text-xs font-medium lg:block", active ? "text-white/75" : "text-subtle")}>{s.hint}</span>
            </span>
          </Link>
        );
      })}
    </nav>
  );
}
