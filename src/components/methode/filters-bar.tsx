"use client";

import { Archive, ListFilter, LoaderCircle, RotateCcw, Search, SlidersHorizontal, X } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { tint } from "@/components/ui/badge";
import { Input, Select } from "@/components/ui/form";
import { withParams } from "@/lib/tickets/filters";
import { STATUS_META, STATUS_ORDER, type TicketStatus } from "@/lib/tickets/status";
import { cn } from "@/lib/utils";

type Opt = { id: string; label: string };

export function FiltersBar({
  statuses,
  lists,
}: {
  statuses: TicketStatus[];
  lists: { criticalities: Opt[]; types: Opt[]; workshops: Opt[]; workstations: (Opt & { workshop_id: string | null })[]; machines: (Opt & { workstation_id: string | null })[]; assignees: Opt[] };
}) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [pending, start] = useTransition();
  const [q, setQ] = useState(params.get("q") ?? "");
  const [open, setOpen] = useState(() => ["crit", "type", "atelier", "poste", "machine", "assigne", "du", "au"].some((k) => params.get(k)));

  function go(patch: Record<string, string | null>) {
    start(() => router.push(`${pathname}${withParams(params, patch)}`, { scroll: false }));
  }

  // Recherche avec un léger délai
  useEffect(() => {
    if ((params.get("q") ?? "") === q) return;
    const t = setTimeout(() => go({ q: q || null }), 350);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  const statusParam = params.get("statut");
  const preset = !statusParam || statusParam === "ouverts" ? "ouverts" : statusParam === "tous" ? "tous" : "custom";

  function toggleStatus(s: TicketStatus) {
    const set = new Set(preset === "tous" ? [] : statuses);
    if (set.has(s)) set.delete(s);
    else set.add(s);
    go({ statut: set.size ? [...set].join(",") : "tous" });
  }

  const multi = (key: string) => (params.get(key) ?? "").split(",").filter(Boolean);
  const station = params.get("poste");
  const workshop = params.get("atelier");
  const activeCount = ["crit", "type", "atelier", "poste", "machine", "assigne", "du", "au", "archives", "retard"].filter((k) => params.get(k)).length;

  return (
    <div className="glass mb-6 space-y-4 rounded-2xl p-4 sm:p-5">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-subtle" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Rechercher : numéro, titre, description, référence, créateur…" className="pl-10 pr-10" aria-label="Rechercher" />
          {pending && <LoaderCircle className="absolute right-3.5 top-1/2 size-4 -translate-y-1/2 animate-spin text-brand" />}
        </div>
        <div className="flex flex-wrap gap-2">
          <Select value={params.get("tri") ?? "recent"} onChange={(e) => go({ tri: e.target.value === "recent" ? null : e.target.value })} className="w-auto min-w-44" aria-label="Trier">
            <option value="recent">Plus récents</option>
            <option value="ancien">Plus anciens</option>
            <option value="criticite">Criticité</option>
            <option value="echeance">Échéance la plus proche</option>
          </Select>
          <button
            type="button"
            onClick={() => setOpen((o) => !o)}
            className={cn("inline-flex h-12 items-center gap-2 rounded-[12px] border px-4 text-sm font-semibold transition-colors", open ? "border-[var(--primary)] bg-primary text-white" : "border-line-strong bg-surface text-fg hover:border-[var(--primary)]")}
            aria-expanded={open}
          >
            <SlidersHorizontal className="size-4" /> Filtres
            {activeCount > 0 && <span className={cn("tabular grid h-5 min-w-5 place-items-center rounded-full px-1 font-mono text-[11px]", open ? "bg-white/20" : "bg-primary text-white")}>{activeCount}</span>}
          </button>
          {(activeCount > 0 || q || statusParam) && (
            <button
              type="button"
              onClick={() => {
                setQ("");
                start(() => router.push(pathname, { scroll: false }));
              }}
              className="inline-flex h-12 items-center gap-2 rounded-[12px] px-3 text-sm font-medium text-subtle hover:text-fg"
            >
              <RotateCcw className="size-4" /> Réinitialiser
            </button>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Statuts">
        <ListFilter className="mr-1 size-3.5 text-subtle" />
        {(["ouverts", "tous"] as const).map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => go({ statut: p === "ouverts" ? null : "tous" })}
            className={cn(
              "h-8 rounded-full border px-3.5 font-head text-[12.5px] font-semibold uppercase tracking-[0.06em] transition-colors",
              preset === p ? "border-transparent bg-primary text-white shadow-[0_4px_12px_color-mix(in_oklab,var(--primary)_30%,transparent)]" : "border-line bg-surface text-muted hover:border-line-strong hover:text-fg",
            )}
          >
            {p === "ouverts" ? "Ouverts" : "Tous"}
          </button>
        ))}
        <span className="mx-1 h-5 w-px bg-line-strong" />
        {STATUS_ORDER.map((s) => {
          const active = preset !== "tous" && statuses.includes(s);
          return (
            <button
              key={s}
              type="button"
              onClick={() => toggleStatus(s)}
              aria-pressed={active}
              className={cn(
                "inline-flex h-8 items-center gap-2 rounded-full border px-3 font-head text-[12px] font-semibold uppercase tracking-[0.06em] transition-colors",
                active ? "" : "border-line bg-surface text-subtle hover:border-line-strong hover:text-fg",
              )}
              style={active ? tint(STATUS_META[s].color) : undefined}
            >
              <span className={cn("size-[7px] rounded-full", active ? STATUS_META[s].dot : "bg-line-strong")} />
              {STATUS_META[s].label}
            </button>
          );
        })}
      </div>

      {open && (
        <div className="grid gap-3 border-t border-line pt-4 sm:grid-cols-2 lg:grid-cols-4">
          <FilterSelect label="Criticité" value={multi("crit")[0] ?? ""} options={lists.criticalities} onChange={(v) => go({ crit: v })} />
          <FilterSelect label="Catégorie" value={multi("type")[0] ?? ""} options={lists.types} onChange={(v) => go({ type: v })} />
          <FilterSelect label="Atelier" value={workshop ?? ""} options={lists.workshops} onChange={(v) => go({ atelier: v, poste: null, machine: null })} />
          <FilterSelect
            label="Poste"
            value={station ?? ""}
            options={lists.workstations.filter((s) => !workshop || !s.workshop_id || s.workshop_id === workshop)}
            onChange={(v) => go({ poste: v, machine: null })}
          />
          <FilterSelect
            label="Machine"
            value={params.get("machine") ?? ""}
            options={lists.machines.filter((m) => !station || !m.workstation_id || m.workstation_id === station)}
            onChange={(v) => go({ machine: v })}
          />
          <FilterSelect
            label="Personne en charge"
            value={params.get("assigne") ?? ""}
            options={[{ id: "moi", label: "Moi" }, { id: "aucun", label: "Non assigné" }, ...lists.assignees]}
            onChange={(v) => go({ assigne: v })}
          />
          <label className="block">
            <span className="eyebrow mb-1.5 block">Créé du</span>
            <Input type="date" value={params.get("du") ?? ""} onChange={(e) => go({ du: e.target.value || null })} className="h-10" />
          </label>
          <label className="block">
            <span className="eyebrow mb-1.5 block">au</span>
            <Input type="date" value={params.get("au") ?? ""} onChange={(e) => go({ au: e.target.value || null })} className="h-10" />
          </label>
          <div className="flex flex-wrap gap-2 sm:col-span-2 lg:col-span-4">
            <Toggle active={params.get("retard") === "1"} onClick={() => go({ retard: params.get("retard") === "1" ? null : "1" })}>
              En retard uniquement
            </Toggle>
            <Toggle active={params.get("archives") === "1"} onClick={() => go({ archives: params.get("archives") === "1" ? null : "1" })}>
              <Archive className="size-4" /> Inclure les archives
            </Toggle>
          </div>
        </div>
      )}
    </div>
  );
}

function FilterSelect({ label, value, options, onChange }: { label: string; value: string; options: Opt[]; onChange: (v: string | null) => void }) {
  return (
    <label className="block">
      <span className="eyebrow mb-1.5 block">{label}</span>
      <div className="relative">
        <Select value={value} onChange={(e) => onChange(e.target.value || null)} className="h-10">
          <option value="">Tous</option>
          {options.map((o) => (
            <option key={o.id} value={o.id}>
              {o.label}
            </option>
          ))}
        </Select>
        {value && (
          <button type="button" onClick={() => onChange(null)} className="absolute right-9 top-1/2 -translate-y-1/2 rounded-sm p-1 text-subtle hover:text-fg" aria-label={`Effacer ${label}`}>
            <X className="size-4" />
          </button>
        )}
      </div>
    </label>
  );
}

function Toggle({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn("inline-flex h-9 items-center gap-2 rounded-full border px-3.5 text-[13px] font-medium transition-colors", active ? "border-[var(--primary)] bg-primary text-white" : "border-line bg-surface text-muted hover:border-line-strong hover:text-fg")}
    >
      {children}
    </button>
  );
}
