import Link from "next/link";
import { cn } from "@/lib/utils";

/** Onglets du dashboard : Indicateurs Méthodes (classeur) / Tickets. */
export function DashboardTabs({ active }: { active: "indicateurs" | "tickets" }) {
  const tabs = [
    { key: "indicateurs", href: "/methode/dashboard", label: "Indicateurs Méthodes" },
    { key: "tickets", href: "/methode/dashboard/tickets", label: "Tickets" },
  ] as const;
  return (
    <nav className="flex flex-wrap gap-2" aria-label="Vues du dashboard">
      {tabs.map((t) => (
        <Link
          key={t.key}
          href={t.href}
          aria-current={active === t.key ? "page" : undefined}
          className={cn(
            "rounded-xl px-4 py-2 text-sm font-semibold transition",
            active === t.key ? "bg-accent text-[#1f2a44] shadow" : "glass-on-dark text-white hover:bg-white/15",
          )}
        >
          {t.label}
        </Link>
      ))}
    </nav>
  );
}
