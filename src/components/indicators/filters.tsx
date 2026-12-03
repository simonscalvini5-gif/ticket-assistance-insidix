"use client";

import { LoaderCircle } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTransition } from "react";
import { MONTHS } from "@/lib/indicators/definitions";
import { withParams } from "@/lib/tickets/filters";

type Opt = { id: string; label: string };

/** Filtres du tableau de bord (comme les listes déroulantes du classeur) : mois, année, machine, version, calcul des délais. */
export function IndicatorFilters({ year, month, machines, versions, years, delayMode }: { year: number; month: number; machines: Opt[]; versions: Opt[]; years: number[]; delayMode: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [pending, start] = useTransition();
  const go = (patch: Record<string, string | null>) => start(() => router.push(`${pathname}${withParams(params, patch)}`, { scroll: false }));

  const field =
    "h-10 w-full rounded-md border border-line-strong bg-surface px-3 text-[14px] text-fg focus:border-brand focus:shadow-[0_0_0_1px_var(--primary)] focus:outline-none dark:bg-surface-sunken";
  const label = "eyebrow mb-1.5 block";
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6" aria-busy={pending}>
      <label className="col-span-1">
        <span className={label}>Mois (réactivité & NC)</span>
        <select className={field} value={month} onChange={(e) => go({ mois: e.target.value })}>
          {MONTHS.map((m, i) => (
            <option key={m} value={i + 1}>
              {m}
            </option>
          ))}
        </select>
      </label>
      <label>
        <span className={label}>Année</span>
        <select className={field} value={year} onChange={(e) => go({ annee: e.target.value })}>
          {years.map((y) => (
            <option key={y} value={y}>
              {y}
            </option>
          ))}
        </select>
      </label>
      <label>
        <span className={label}>Machine</span>
        <select className={field} value={params.get("machine") ?? ""} onChange={(e) => go({ machine: e.target.value || null })}>
          <option value="">Toutes</option>
          {machines.map((m) => (
            <option key={m.id} value={m.id}>
              {m.label}
            </option>
          ))}
        </select>
      </label>
      <label>
        <span className={label}>Version</span>
        <select className={field} value={params.get("version") ?? ""} onChange={(e) => go({ version: e.target.value || null })}>
          <option value="">Toutes</option>
          {versions.map((v) => (
            <option key={v.id} value={v.id}>
              {v.label}
            </option>
          ))}
        </select>
      </label>
      <label>
        <span className={label}>Calcul des délais</span>
        <select className={field} value={delayMode} onChange={(e) => go({ delais: e.target.value })}>
          <option value="calendaires">Calendaires</option>
          <option value="ouvres">Ouvrés</option>
        </select>
      </label>
      <div className="flex items-end">{pending && <LoaderCircle className="mb-2.5 size-4 animate-spin text-brand" aria-label="Chargement" />}</div>
    </div>
  );
}
