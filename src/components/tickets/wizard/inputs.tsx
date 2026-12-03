"use client";

import { Check, Minus, Plus, Search } from "lucide-react";
import { useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Grille de gros boutons de choix (adaptés aux gants et aux tablettes). */
export function ChipPicker<T extends string>({
  options,
  value,
  onChange,
  multiple = false,
  columns = "grid-cols-2 sm:grid-cols-3 lg:grid-cols-4",
  allowNone = false,
  noneLabel = "Aucun / je ne sais pas",
  searchable,
  ariaLabel,
}: {
  options: { value: T; label: string; hint?: string; icon?: ReactNode }[];
  value: T | T[] | null;
  onChange: (v: T | T[] | null) => void;
  multiple?: boolean;
  columns?: string;
  allowNone?: boolean;
  noneLabel?: string;
  searchable?: boolean;
  ariaLabel?: string;
}) {
  const [q, setQ] = useState("");
  const showSearch = searchable ?? options.length > 12;
  const filtered = q ? options.filter((o) => o.label.toLowerCase().includes(q.toLowerCase())) : options;
  const selected = (v: T) => (Array.isArray(value) ? value.includes(v) : value === v);

  function toggle(v: T) {
    if (multiple) {
      const arr = Array.isArray(value) ? value : [];
      onChange(arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v]);
    } else {
      onChange(value === v && allowNone ? null : v);
    }
  }

  return (
    <div>
      {showSearch && (
        <div className="relative mb-3">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-subtle" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Rechercher…"
            className="h-11 w-full rounded-md border border-line-strong bg-surface pl-11 pr-4 text-[16px] text-fg focus:border-brand focus:shadow-[0_0_0_1px_var(--primary)] focus:outline-none sm:text-[15px]"
          />
        </div>
      )}
      <div className={cn("grid gap-2", columns)} role={multiple ? "group" : "radiogroup"} aria-label={ariaLabel}>
        {allowNone && !multiple && (
          <ChipButton active={value === null} onClick={() => onChange(null)} muted>
            {noneLabel}
          </ChipButton>
        )}
        {filtered.map((o) => (
          <ChipButton key={o.value} active={selected(o.value)} onClick={() => toggle(o.value)} hint={o.hint} icon={o.icon} multiple={multiple}>
            {o.label}
          </ChipButton>
        ))}
        {filtered.length === 0 && <p className="col-span-full py-3 text-sm text-subtle">Aucun résultat.</p>}
      </div>
    </div>
  );
}

function ChipButton({
  active,
  onClick,
  children,
  hint,
  icon,
  muted,
  multiple,
}: {
  active: boolean;
  onClick: () => void;
  children: ReactNode;
  hint?: string;
  icon?: ReactNode;
  muted?: boolean;
  multiple?: boolean;
}) {
  return (
    <button
      type="button"
      role={multiple ? "checkbox" : "radio"}
      aria-checked={active}
      onClick={onClick}
      className={cn(
        "relative flex min-h-[52px] items-center gap-2.5 rounded-md border px-4 py-2.5 text-left text-[14px] font-medium transition-colors",
        active
          ? "border-[var(--primary)] bg-primary text-white"
          : cn("border-line-strong bg-surface text-fg hover:border-fg/50", muted && "text-subtle"),
      )}
    >
      {icon}
      <span className="min-w-0 flex-1">
        <span className="block leading-tight">{children}</span>
        {hint && <span className={cn("mt-0.5 block text-xs", active ? "text-white/75" : "text-subtle")}>{hint}</span>}
      </span>
      {active && <Check className="size-4 shrink-0" strokeWidth={2.5} />}
    </button>
  );
}

/** Saisie d'un nombre avec gros boutons − / + et raccourcis. */
export function NumberStepper({
  value,
  onChange,
  step = 1,
  quick,
  unit,
  id,
  invalid,
}: {
  value: number | null;
  onChange: (v: number | null) => void;
  step?: number;
  quick?: number[];
  unit?: string;
  id?: string;
  invalid?: boolean;
}) {
  const v = value ?? 0;
  return (
    <div className="space-y-2">
      <div className="flex items-stretch gap-2">
        <button
          type="button"
          onClick={() => onChange(Math.max(0, v - step))}
          className="grid h-12 w-14 shrink-0 place-items-center rounded-md border border-line-strong bg-surface text-fg transition-colors hover:border-fg/50 hover:bg-sunken"
          aria-label="Diminuer"
        >
          <Minus className="size-5" strokeWidth={1.75} />
        </button>
        <div className="relative flex-1">
          <input
            id={id}
            type="number"
            inputMode="numeric"
            min={0}
            value={value ?? ""}
            placeholder="0"
            aria-invalid={invalid || undefined}
            onChange={(e) => onChange(e.target.value === "" ? null : Math.max(0, Number(e.target.value)))}
            className="tabular h-12 w-full rounded-md border border-line-strong bg-surface px-4 text-center font-mono text-xl font-medium text-fg focus:border-brand focus:shadow-[0_0_0_1px_var(--primary)] focus:outline-none"
          />
          {unit && <span className="eyebrow pointer-events-none absolute right-4 top-1/2 -translate-y-1/2">{unit}</span>}
        </div>
        <button
          type="button"
          onClick={() => onChange(v + step)}
          className="grid h-12 w-14 shrink-0 place-items-center rounded-md border border-line-strong bg-surface text-fg transition-colors hover:border-fg/50 hover:bg-sunken"
          aria-label="Augmenter"
        >
          <Plus className="size-5" strokeWidth={1.75} />
        </button>
      </div>
      {quick && (
        <div className="flex flex-wrap gap-2">
          {quick.map((q) => (
            <button
              key={q}
              type="button"
              onClick={() => onChange(q)}
              className={cn(
                "tabular h-9 rounded-sm border px-3 font-mono text-[12px] transition-colors",
                value === q ? "border-[var(--primary)] bg-primary text-white" : "border-line bg-surface text-muted hover:border-line-strong hover:text-fg",
              )}
            >
              {q}
              {unit ? ` ${unit}` : ""}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/** Oui / Non en deux gros boutons. */
export function YesNo({ value, onChange, yesTone = "danger" }: { value: boolean | null; onChange: (v: boolean) => void; yesTone?: "danger" | "brand" }) {
  return (
    <div className="grid grid-cols-2 gap-2" role="radiogroup">
      {[
        { v: true, label: "Oui" },
        { v: false, label: "Non" },
      ].map((o) => {
        const active = value === o.v;
        return (
          <button
            key={o.label}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(o.v)}
            className={cn(
              "h-14 rounded-md border text-base font-semibold transition-colors",
              active
                ? o.v
                  ? yesTone === "danger"
                    ? "border-danger bg-danger text-white"
                    : "border-[var(--primary)] bg-primary text-white"
                  : "border-fg bg-fg text-bg"
                : "border-line-strong bg-surface text-fg hover:border-fg/50",
            )}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
