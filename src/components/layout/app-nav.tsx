"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "framer-motion";
import { ClipboardList, House, Inbox, LayoutDashboard, Plus, Settings } from "lucide-react";
import { cn } from "@/lib/utils";
import type { NavItem } from "./nav-items";

const ICONS = { home: House, plus: Plus, inbox: Inbox, dashboard: LayoutDashboard, settings: Settings, indicators: ClipboardList };

function isActive(pathname: string, item: NavItem) {
  if (item.exact) return pathname === item.href;
  return pathname === item.href || pathname.startsWith(item.href + "/");
}

/** Navigation principale (ordinateur / tablette en paysage). */
export function DesktopNav({ items }: { items: NavItem[] }) {
  const pathname = usePathname();
  return (
    <nav className="hidden flex-1 items-stretch justify-center gap-1 self-stretch lg:flex" aria-label="Navigation principale">
      {items.map((item) => {
        const Icon = ICONS[item.icon];
        const active = isActive(pathname, item);
        return (
          <Link
            key={item.href}
            href={item.href}
            className={cn(
              "relative inline-flex items-center gap-2 whitespace-nowrap px-2.5 text-[15px] transition-colors xl:px-3.5 xl:text-[15.5px]",
              active ? "font-medium text-brand" : "text-muted hover:text-brand",
            )}
            aria-current={active ? "page" : undefined}
          >
            <Icon className={cn("size-4", item.icon === "plus" && "text-accent")} strokeWidth={2.2} />
            <span className="xl:hidden">{item.short}</span>
            <span className="hidden xl:inline">{item.label}</span>
            {active && (
              <motion.span
                layoutId="nav-ink"
                className="absolute inset-x-2 bottom-0 h-[3px] rounded-full bg-accent"
                transition={{ type: "spring", stiffness: 380, damping: 32 }}
              />
            )}
          </Link>
        );
      })}
    </nav>
  );
}

/** Barre d'onglets en bas d'écran (smartphone, tablette) : grosses zones tactiles. */
export function MobileNav({ items }: { items: NavItem[] }) {
  const pathname = usePathname();
  // Mode « focus » pendant la création d'un ticket : la barre d'actions de l'assistant prend la place
  if (pathname === "/tickets/nouveau") return null;
  items = items.filter((i) => !i.desktopOnly);
  return (
    <nav
      className="fixed inset-x-3 bottom-3 z-40 flex items-stretch justify-around rounded-3xl border border-line bg-white/95 px-1 pb-[max(env(safe-area-inset-bottom),0.25rem)] pt-1 shadow-deep backdrop-blur-md lg:hidden dark:bg-[#101e3b]/95"
      aria-label="Navigation"
    >
      {items.map((item) => {
        const Icon = ICONS[item.icon];
        const active = isActive(pathname, item);
        if (item.icon === "plus") {
          return (
            <Link key={item.href} href={item.href} className="-mt-7 flex flex-col items-center gap-1 px-1" aria-label={item.label}>
              <span className="grid size-16 place-items-center rounded-full bg-brand text-white shadow-[0_14px_30px_-10px_var(--brand)] ring-4 ring-accent transition active:scale-95">
                <Plus className="size-8" strokeWidth={2.5} />
              </span>
              <span className="text-[11px] font-bold text-brand">{item.short}</span>
            </Link>
          );
        }
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex min-w-16 flex-1 flex-col items-center justify-center gap-1 rounded-2xl py-2 text-[11px] font-semibold transition",
              active ? "text-brand" : "text-subtle",
            )}
          >
            <Icon className="size-6" strokeWidth={active ? 2.4 : 2} />
            {item.short}
          </Link>
        );
      })}
    </nav>
  );
}
