import type { ReactNode } from "react";
import { NetworkCanvas } from "@/components/brand/network-canvas";
import { cn } from "@/lib/utils";

/**
 * Bandeau de page (charte TDM by Insidix) : pleine largeur, dégradé bleu, fond « réseau » animé,
 * surtitre jaune en capitales, titre blanc en Barlow Semi Condensed.
 */
export function PageHeader({
  title,
  description,
  actions,
  eyebrow,
  children,
  className,
  compact,
}: {
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  eyebrow?: ReactNode;
  children?: ReactNode;
  className?: string;
  compact?: boolean;
}) {
  return (
    <section className={cn("bg-brand-gradient relative left-1/2 -mt-6 mb-8 w-screen -translate-x-1/2 overflow-hidden text-white sm:-mt-8", className)}>
      <NetworkCanvas className="absolute inset-0 size-full" />
      <div className={cn("relative mx-auto flex max-w-7xl flex-col gap-5 px-4 sm:px-6 lg:px-8", compact ? "py-7" : "py-10 sm:py-12")}>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0">
            {eyebrow && <div className="mb-1.5 text-[13px] font-semibold uppercase tracking-[0.16em] text-accent">{eyebrow}</div>}
            <h1 className={cn("font-head font-bold leading-[1.05] tracking-tight text-white", compact ? "text-3xl sm:text-4xl" : "text-4xl sm:text-5xl")}>{title}</h1>
            {description && <p className="mt-2 max-w-2xl text-[17px] text-white/85">{description}</p>}
          </div>
          {actions && <div className="flex flex-wrap items-center gap-3">{actions}</div>}
        </div>
        {children}
      </div>
    </section>
  );
}

export function EmptyState({ icon, title, description, action }: { icon?: ReactNode; title: ReactNode; description?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-line bg-surface px-6 py-14 text-center">
      {icon && <div className="mb-4 grid size-16 place-items-center rounded-2xl bg-brand/10 text-brand">{icon}</div>}
      <h3 className="text-lg font-semibold text-fg">{title}</h3>
      {description && <p className="mt-1 max-w-md text-sm text-muted">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function Kbd({ children }: { children: ReactNode }) {
  return <kbd className="rounded-md border border-line bg-sunken px-1.5 py-0.5 font-mono text-xs text-muted">{children}</kbd>;
}

export function Avatar({ name, className }: { name: string; className?: string }) {
  const letters = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((s) => s[0]?.toUpperCase())
    .join("");
  return (
    <span className={cn("grid size-9 shrink-0 place-items-center rounded-full bg-brand text-sm font-semibold text-white ring-2 ring-accent/70", className)} aria-hidden>
      {letters || "?"}
    </span>
  );
}
