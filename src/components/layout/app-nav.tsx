"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ClipboardList, House, Inbox, LayoutDashboard, Plus, Settings } from "lucide-react";
import { cn } from "@/lib/utils";
import type { NavItem } from "./nav-items";

const ICONS = { home: House, plus: Plus, inbox: Inbox, dashboard: LayoutDashboard, settings: Settings, indicators: ClipboardList };

function isActive(pathname: string, item: NavItem) {
  if (item.exact) return pathname === item.href || (item.href === "/methode" && pathname.startsWith("/tickets/"));
  return pathname === item.href || pathname.startsWith(item.href + "/");
}

/** Onglets de l'espace Méthode (ordinateur) : texte sobre, filet actif sous l'onglet. */
export function DesktopNav({ items }: { items: NavItem[] }) {
  const pathname = usePathname();
  if (items.length === 0) return null;
  return (
    <nav className="hidden items-stretch gap-1 lg:flex" aria-label="Navigation principale">
      {items.map((item) => {
        const Icon = ICONS[item.icon];
        const active = isActive(pathname, item);
        return (
          <Link
            key={item.href}
            href={item.href}
            className={cn(
              "relative inline-flex items-center gap-2 whitespace-nowrap px-3 text-[14px] transition-colors",
              active ? "font-medium text-fg" : "text-subtle hover:text-fg",
            )}
            aria-current={active ? "page" : undefined}
          >
            <Icon className={cn("size-4", active ? "text-brand" : "")} strokeWidth={1.75} />
            {item.label}
            {active && <span className="absolute inset-x-3 -bottom-px h-[2px] bg-[var(--primary)]" aria-hidden />}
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
      className="fixed inset-x-0 bottom-0 z-40 flex items-stretch border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden"
      aria-label="Navigation"
    >
      {entries.map((item) => {
        if (item === "create") {
          return (
            <Link key="create" href="/tickets/nouveau" className="flex flex-1 flex-col items-center justify-center gap-1 py-2" aria-label="Nouveau ticket">
              <span className="grid size-9 place-items-center bg-primary text-white">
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
              "relative flex flex-1 flex-col items-center justify-center gap-1 py-2.5 font-mono text-[10px] uppercase tracking-[0.08em] transition-colors",
              active ? "text-fg" : "text-subtle",
            )}
          >
            {active && <span className="absolute inset-x-4 top-0 h-[2px] bg-[var(--primary)]" aria-hidden />}
            <Icon className={cn("size-5", active && "text-brand")} strokeWidth={1.75} />
            {item.short}
          </Link>
        );
      })}
    </nav>
  );
}
