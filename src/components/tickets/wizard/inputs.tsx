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
          <Search className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-subtle" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Rechercher…"
            className="h-12 w-full rounded-2xl border border-line bg-surface-strong pl-12 pr-4 text-[16px] text-fg focus:border-brand/60 focus:outline-none focus:ring-4 focus:ring-brand/15"
          />
        </div>
      )}
      <div className={cn("grid gap-2.5", columns)} role={multiple ? "group" : "radiogroup"} aria-label={ariaLabel}>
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
        "relative flex min-h-14 items-center gap-2.5 rounded-2xl px-4 py-3 text-left text-[15px] font-semibold transition-all active:scale-[0.97]",
        active
          ? "bg-brand text-white shadow-[0_10px_24px_-10px_var(--brand)] ring-2 ring-brand"
          : cn("bg-surface-strong/80 text-fg ring-1 ring-line hover:-translate-y-0.5 hover:shadow-md", muted && "text-subtle"),
      )}
    >
      {icon}
      <span className="min-w-0 flex-1">
        <span className="block leading-tight">{children}</span>
        {hint && <span className={cn("mt-0.5 block text-xs font-medium", active ? "text-white/80" : "text-subtle")}>{hint}</span>}
      </span>
      {active && <Check className="size-5 shrink-0" strokeWidth={3} />}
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
    <div className="space-y-2.5">
      <div className="flex items-stretch gap-2">
        <button
          type="button"
          onClick={() => onChange(Math.max(0, v - step))}
          className="grid h-14 w-16 shrink-0 place-items-center rounded-2xl bg-surface-strong text-fg ring-1 ring-line transition hover:bg-fg/5 active:scale-95"
          aria-label="Diminuer"
        >
          <Minus className="size-6" />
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
            className="h-14 w-full rounded-2xl border border-line bg-surface-strong px-4 text-center text-xl font-bold text-fg focus:border-brand/60 focus:outline-none focus:ring-4 focus:ring-brand/15"
          />
          {unit && <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-sm text-subtle">{unit}</span>}
        </div>
        <button
          type="button"
          onClick={() => onChange(v + step)}
          className="grid h-14 w-16 shrink-0 place-items-center rounded-2xl bg-surface-strong text-fg ring-1 ring-line transition hover:bg-fg/5 active:scale-95"
          aria-label="Augmenter"
        >
          <Plus className="size-6" />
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
                "h-10 rounded-xl px-3.5 text-sm font-semibold ring-1 transition",
                value === q ? "bg-brand text-white ring-brand" : "bg-surface-strong/70 text-muted ring-line hover:text-fg",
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
    <div className="grid grid-cols-2 gap-3" role="radiogroup">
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
              "h-16 rounded-2xl text-lg font-bold transition-all active:scale-[0.97]",
              active
                ? o.v
                  ? yesTone === "danger"
                    ? "bg-rose-600 text-white shadow-[0_12px_28px_-12px_rgb(225_29_72)]"
                    : "bg-brand text-white"
                  : "bg-emerald-600 text-white shadow-[0_12px_28px_-12px_rgb(5_150_105)]"
                : "bg-surface-strong/80 text-fg ring-1 ring-line hover:-translate-y-0.5",
            )}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
