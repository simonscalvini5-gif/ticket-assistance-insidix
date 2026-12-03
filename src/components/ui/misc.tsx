import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * Titre de page sobre : étiquette technique, titre, description et actions,
 * séparés du contenu par un filet. Les éléments `children` s'affichent dessous.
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
    <section className={cn("mb-8 border-b border-line", compact ? "pb-5" : "pb-6", className)}>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          {eyebrow && <div className="eyebrow mb-2 flex items-center gap-2">
            <span className="inline-block size-[5px] bg-accent" aria-hidden />
            {eyebrow}
          </div>}
          <h1 className={cn("font-semibold leading-[1.1] tracking-[-0.025em] text-fg", compact ? "text-2xl sm:text-[28px]" : "text-[28px] sm:text-[34px]")}>{title}</h1>
          {description && <p className="mt-2 max-w-2xl text-[15px] leading-relaxed text-muted">{description}</p>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
      {children && <div className="mt-6 space-y-5">{children}</div>}
    </section>
  );
}

export function EmptyState({ icon, title, description, action }: { icon?: ReactNode; title: ReactNode; description?: ReactNode; action?: ReactNode }) {
  return (
    <div className="bg-grid flex flex-col items-center justify-center rounded-xl border border-dashed border-line-strong bg-surface px-6 py-14 text-center">
      {icon && <div className="mb-4 grid size-12 place-items-center border border-line bg-surface text-subtle [&_svg]:size-6">{icon}</div>}
      <h3 className="text-base font-semibold text-fg">{title}</h3>
      {description && <p className="mt-1 max-w-md text-sm text-muted">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function Kbd({ children }: { children: ReactNode }) {
  return <kbd className="rounded-sm border border-line bg-sunken px-1.5 py-0.5 font-mono text-xs text-muted">{children}</kbd>;
}

export function Avatar({ name, className }: { name: string; className?: string }) {
  const letters = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((s) => s[0]?.toUpperCase())
    .join("");
  return (
    <span
      className={cn("grid size-9 shrink-0 place-items-center rounded-sm bg-fg font-mono text-[12px] font-medium tracking-wider text-bg", className)}
      aria-hidden
    >
      {letters || "?"}
    </span>
  );
}
