import Link from "next/link";
import { cn } from "@/lib/utils";

/** Onglets du dashboard : Indicateurs Méthodes (classeur) / Tickets. */
export function DashboardTabs({ active }: { active: "indicateurs" | "tickets" }) {
  const tabs = [
    { key: "indicateurs", href: "/methode/dashboard", label: "Indicateurs Méthodes" },
    { key: "tickets", href: "/methode/dashboard/tickets", label: "Tickets" },
  ] as const;
  return (
    <nav className="inline-flex rounded-md border border-line-strong bg-surface p-0.5" aria-label="Vues du dashboard">
      {tabs.map((t) => (
        <Link
          key={t.key}
          href={t.href}
          aria-current={active === t.key ? "page" : undefined}
          className={cn(
            "inline-flex h-8 items-center rounded-sm px-3.5 text-[13px] font-medium transition-colors",
            active === t.key ? "bg-fg text-bg" : "text-muted hover:text-fg",
          )}
        >
          {t.label}
        </Link>
      ))}
    </nav>
  );
}
