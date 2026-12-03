"use client";

import { CalendarRange, LoaderCircle } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTransition } from "react";
import { Input, Select } from "@/components/ui/form";
import { PERIODS } from "@/lib/dashboard/definitions";
import { withParams } from "@/lib/tickets/filters";
import { cn } from "@/lib/utils";

type Opt = { id: string; label: string };

/** Filtres du dashboard : période, atelier, catégorie, criticité (une seule ligne au-dessus des graphiques). */
export function DashboardFilters({ workshops, types, criticalities }: { workshops: Opt[]; types: Opt[]; criticalities: Opt[] }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [pending, start] = useTransition();
  const go = (patch: Record<string, string | null>) => start(() => router.push(`${pathname}${withParams(params, patch)}`, { scroll: false }));
  const period = params.get("periode") ?? "90j";

  return (
    <div className="no-print glass mb-6 flex flex-col gap-3 rounded-2xl p-4 xl:flex-row xl:items-center">
      <div className="flex flex-wrap items-center gap-1.5" role="radiogroup" aria-label="Période">
        <CalendarRange className="mr-1 size-3.5 text-subtle" />
        {PERIODS.map((p) => (
          <button
            key={p.key}
            type="button"
            role="radio"
            aria-checked={period === p.key}
            onClick={() => go({ periode: p.key === "90j" ? null : p.key, ...(p.key !== "perso" ? { du: null, au: null } : {}) })}
            className={cn("h-8 rounded-full px-3 font-head text-[12.5px] font-semibold uppercase tracking-[0.05em] transition-all", period === p.key ? "bg-primary text-white shadow-[0_4px_12px_color-mix(in_oklab,var(--primary)_30%,transparent)]" : "text-muted hover:bg-sunken hover:text-fg")}
          >
            {p.label}
          </button>
        ))}
        {pending && <LoaderCircle className="ml-1 size-4 animate-spin text-brand" />}
      </div>
      {period === "perso" && (
        <div className="flex items-center gap-2">
          <Input type="date" aria-label="Du" value={params.get("du") ?? ""} onChange={(e) => go({ du: e.target.value || null })} className="h-10 w-40" />
          <span className="text-subtle">→</span>
          <Input type="date" aria-label="Au" value={params.get("au") ?? ""} onChange={(e) => go({ au: e.target.value || null })} className="h-10 w-40" />
        </div>
      )}
      <div className="grid flex-1 grid-cols-1 gap-2 sm:grid-cols-3 xl:ml-auto xl:max-w-2xl">
        {[
          { key: "atelier", label: "Tous les ateliers", opts: workshops },
          { key: "type", label: "Toutes les catégories", opts: types },
          { key: "crit", label: "Toutes les criticités", opts: criticalities },
        ].map((s) => (
          <Select key={s.key} aria-label={s.label} value={params.get(s.key) ?? ""} onChange={(e) => go({ [s.key]: e.target.value || null })} className="h-10 text-sm">
            <option value="">{s.label}</option>
            {s.opts.map((o) => (
              <option key={o.id} value={o.id}>
                {o.label}
              </option>
            ))}
          </Select>
        ))}
      </div>
    </div>
  );
}
