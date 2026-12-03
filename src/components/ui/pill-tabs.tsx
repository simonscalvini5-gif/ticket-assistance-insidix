"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, type ReactNode } from "react";
import { cn } from "@/lib/utils";

export type PillTab = {
  href: string;
  label: string;
  icon?: ReactNode;
  exact?: boolean;
  badge?: number;
  /** Trait vertical avant l'onglet (sépare deux groupes) */
  divider?: boolean;
};

/** Onglets en pilules (navigation par liens), défilement horizontal sur smartphone. */
export function PillTabs({ tabs, className, label }: { tabs: PillTab[]; className?: string; label: string }) {
  const pathname = usePathname();
  const ref = useRef<HTMLElement>(null);
  // Sur smartphone, l'onglet actif est ramené dans la partie visible de la barre
  useEffect(() => {
    const nav = ref.current;
    const el = nav?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!nav || !el || nav.scrollWidth <= nav.clientWidth) return;
    const offset = el.getBoundingClientRect().left - nav.getBoundingClientRect().left;
    nav.scrollTo({ left: nav.scrollLeft + offset - (nav.clientWidth - el.offsetWidth) / 2 });
  }, [pathname]);
  return (
    <nav ref={ref} aria-label={label} className={cn("no-print -mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0", className)}>
      <div className="inline-flex gap-1 rounded-full bg-sunken p-1">
        {tabs.map((t) => {
          const active = t.exact ? pathname === t.href : pathname === t.href || pathname.startsWith(t.href + "/");
          return [
            t.divider && <span key={`${t.href}-sep`} className="mx-1 my-2 w-px shrink-0 bg-line-strong" aria-hidden />,
            <Link
              key={t.href}
              href={t.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "inline-flex h-10 shrink-0 items-center gap-2 whitespace-nowrap rounded-full px-4 text-[14.5px] font-medium transition-all [&_svg]:size-4",
                active ? "bg-surface text-brand shadow-[0_2px_8px_rgb(21_43_92/0.12)]" : "text-subtle hover:text-fg",
              )}
            >
              {t.icon}
              {t.label}
              {!!t.badge && (
                <span className="tabular grid h-5 min-w-5 place-items-center rounded-full bg-accent px-1.5 font-mono text-[12px] font-semibold text-[#1f2a44]">
                  {t.badge}
                </span>
              )}
            </Link>,
          ];
        })}
      </div>
    </nav>
  );
}
