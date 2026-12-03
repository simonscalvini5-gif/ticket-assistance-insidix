import Link from "next/link";
import { cn } from "@/lib/utils";

/** Onglets du dashboard : Indicateurs Méthodes (classeur) / Tickets. */
export function DashboardTabs({ active }: { active: "indicateurs" | "tickets" }) {
  const tabs = [
    { key: "indicateurs", href: "/methode/dashboard", label: "Indicateurs Méthodes" },
    { key: "tickets", href: "/methode/dashboard/tickets", label: "Tickets" },
  ] as const;
  return (
    <nav className="inline-flex rounded-full bg-sunken p-1" aria-label="Vues du dashboard">
      {tabs.map((t) => (
        <Link
          key={t.key}
          href={t.href}
          aria-current={active === t.key ? "page" : undefined}
          className={cn(
            "inline-flex h-9 items-center rounded-full px-4 text-[14px] font-medium transition-all",
            active === t.key ? "bg-surface text-brand shadow-[0_2px_8px_rgb(21_43_92/0.12)]" : "text-subtle hover:text-fg",
          )}
        >
          {t.label}
        </Link>
      ))}
    </nav>
  );
}
