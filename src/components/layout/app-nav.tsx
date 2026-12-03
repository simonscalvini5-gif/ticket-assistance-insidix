"use client";

import { motion } from "framer-motion";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ClipboardList, House, Inbox, LayoutDashboard, Plus, Scissors, Settings } from "lucide-react";
import { cn } from "@/lib/utils";
import type { NavItem } from "./nav-items";

const ICONS = { home: House, plus: Plus, inbox: Inbox, dashboard: LayoutDashboard, settings: Settings, indicators: ClipboardList, cut: Scissors };

function isActive(pathname: string, item: NavItem) {
  if (item.exact) return pathname === item.href || (item.href === "/methode" && pathname.startsWith("/tickets/"));
  if (item.href === "/accueil") return pathname === "/accueil" || pathname.startsWith("/tickets/");
  return pathname === item.href || pathname.startsWith(item.href + "/");
}

/** Navigation centrée (ordinateur) : texte simple, trait jaune qui glisse sous l'onglet actif. */
export function DesktopNav({ items }: { items: NavItem[] }) {
  const pathname = usePathname();
  if (items.length === 0) return null;
  return (
    <nav className="hidden flex-1 items-center justify-center gap-1 lg:flex" aria-label="Navigation principale">
      {items.map((item) => {
        const active = isActive(pathname, item);
        return (
          <Link
            key={item.href}
            href={item.href}
            className={cn(
              "relative whitespace-nowrap px-3.5 py-2 text-[15.5px] transition-colors",
              active ? "font-medium text-brand" : "text-muted hover:text-brand",
            )}
            aria-current={active ? "page" : undefined}
          >
            {item.label}
            {active && (
              <motion.span
                layoutId="nav-ink"
                transition={{ type: "spring", stiffness: 420, damping: 34 }}
                className="absolute inset-x-3.5 -bottom-1 h-[3px] rounded-full bg-accent"
                aria-hidden
              />
            )}
          </Link>
        );
      })}
    </nav>
  );
}

/** Barre d'onglets en bas d'écran (espace Méthode sur smartphone / tablette). */
export function MobileNav({ items, canCreate }: { items: NavItem[]; canCreate: boolean }) {
  const pathname = usePathname();
  // Mode « focus » pendant la création d'un ticket : la barre d'actions de l'assistant prend la place
  if (pathname === "/tickets/nouveau") return null;
  const visible = items.filter((i) => !i.desktopOnly);
  const entries: (NavItem | "create")[] = [...visible];
  if (canCreate) entries.splice(Math.min(1, entries.length), 0, "create");
  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-40 flex items-stretch bg-[var(--header-bg)] pb-[env(safe-area-inset-bottom)] shadow-[0_-8px_30px_rgb(21_43_92/0.1)] backdrop-blur-xl lg:hidden"
      aria-label="Navigation"
    >
      {entries.map((item) => {
        if (item === "create") {
          return (
            <Link key="create" href="/tickets/nouveau" className="flex flex-1 flex-col items-center justify-center gap-1 py-2" aria-label="Nouveau ticket">
              <span className="btn-primary grid size-11 place-items-center rounded-full">
                <Plus className="size-5" strokeWidth={2} />
              </span>
            </Link>
          );
        }
        const Icon = ICONS[item.icon];
        const active = isActive(pathname, item);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "relative flex flex-1 flex-col items-center justify-center gap-1 py-2.5 text-[11.5px] font-medium transition-colors",
              active ? "text-brand" : "text-subtle",
            )}
          >
            {active && <span className="absolute inset-x-6 top-0 h-[3px] rounded-full bg-accent" aria-hidden />}
            <Icon className={cn("size-5", active && "text-brand")} strokeWidth={1.75} />
            {item.short}
          </Link>
        );
      })}
    </nav>
  );
}
