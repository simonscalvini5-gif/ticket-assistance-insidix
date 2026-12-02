"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "framer-motion";
import { House, Inbox, LayoutDashboard, Plus, Settings } from "lucide-react";
import { cn } from "@/lib/utils";
import type { NavItem } from "./nav-items";

const ICONS = { home: House, plus: Plus, inbox: Inbox, dashboard: LayoutDashboard, settings: Settings };

function isActive(pathname: string, item: NavItem) {
  if (item.exact) return pathname === item.href;
  return pathname === item.href || pathname.startsWith(item.href + "/");
}

/** Navigation principale (ordinateur / tablette en paysage). */
export function DesktopNav({ items }: { items: NavItem[] }) {
  const pathname = usePathname();
  return (
    <nav className="hidden items-center gap-1 rounded-2xl bg-sunken/70 p-1 lg:flex" aria-label="Navigation principale">
      {items.map((item) => {
        const Icon = ICONS[item.icon];
        const active = isActive(pathname, item);
        return (
          <Link
            key={item.href}
            href={item.href}
            className={cn(
              "relative inline-flex h-10 items-center gap-2 rounded-xl px-3.5 text-sm font-semibold transition-colors",
              active ? "text-fg" : "text-subtle hover:text-fg",
            )}
            aria-current={active ? "page" : undefined}
          >
            {active && (
              <motion.span
                layoutId="nav-pill"
                className="absolute inset-0 rounded-xl bg-surface-strong shadow-md"
                transition={{ type: "spring", stiffness: 380, damping: 30 }}
              />
            )}
            <Icon className={cn("relative size-4", item.icon === "plus" && "text-brand")} />
            <span className="relative">{item.label}</span>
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
  return (
    <nav
      className="glass-strong fixed inset-x-3 bottom-3 z-40 flex items-stretch justify-around rounded-3xl px-1 pb-[max(env(safe-area-inset-bottom),0.25rem)] pt-1 lg:hidden"
      aria-label="Navigation"
    >
      {items.map((item) => {
        const Icon = ICONS[item.icon];
        const active = isActive(pathname, item);
        if (item.icon === "plus") {
          return (
            <Link key={item.href} href={item.href} className="-mt-7 flex flex-col items-center gap-1 px-1" aria-label={item.label}>
              <span className="bg-brand-gradient grid size-16 place-items-center rounded-full text-white shadow-[0_14px_30px_-10px_var(--brand)] ring-4 ring-bg transition active:scale-95">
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
