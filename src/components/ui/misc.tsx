import type { ReactNode } from "react";
import { HeroPhoto } from "@/components/brand/hero-photo";
import { NetworkCanvas } from "@/components/brand/network-canvas";
import { cn } from "@/lib/utils";

/**
 * Bandeau de page (charte TDM by Insidix, comme l'outil Goulottes) : pleine largeur, dégradé bleu,
 * fond « réseau » animé, surtitre jaune, grand titre blanc, photo de machine TDM à droite.
 * Les éléments `children` s'affichent sous le bandeau.
 */
export function PageHeader({
  title,
  description,
  actions,
  eyebrow,
  children,
  className,
  compact,
  photo = "/img/machine-compact3.webp",
}: {
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  eyebrow?: ReactNode;
  children?: ReactNode;
  className?: string;
  compact?: boolean;
  photo?: string | null;
}) {
  return (
    <>
      <section
        data-hero
        className={cn("bg-hero relative left-1/2 -mt-6 mb-10 w-screen -translate-x-1/2 overflow-hidden text-white sm:-mt-8", className)}
      >
        <NetworkCanvas className="absolute inset-0 size-full" />
        {photo && <HeroPhoto src={photo} className={cn("bottom-3", compact ? "h-[150px] lg:h-[170px]" : "h-[180px] lg:h-[215px]")} />}
        <div className={cn("relative z-[1] mx-auto max-w-7xl px-4 sm:px-6 lg:px-8", compact ? "py-8 sm:py-10" : "py-10 sm:py-14")}>
          <div className="max-w-2xl md:max-w-[60%]">
            {eyebrow && <p className="animate-fade-up text-[12.5px] font-semibold uppercase tracking-[0.16em] text-accent">{eyebrow}</p>}
            <h1
              className={cn(
                "animate-fade-up font-head font-bold leading-[1.04] text-white [animation-delay:60ms]",
                eyebrow && "mt-1.5",
                compact ? "text-[32px] sm:text-[40px]" : "text-[34px] sm:text-[46px] lg:text-[54px]",
              )}
            >
              {title}
            </h1>
            {description && <p className="animate-fade-up mt-2.5 text-[16px] leading-relaxed text-white/85 [animation-delay:120ms] sm:text-[17.5px]">{description}</p>}
            {actions && <div className="on-hero animate-fade-up mt-6 flex flex-wrap items-center gap-3 [animation-delay:180ms]">{actions}</div>}
          </div>
        </div>
      </section>
      {children && <div className="mb-8 space-y-5">{children}</div>}
    </>
  );
}

/** Titre de section en capitales, souligné d'un trait jaune (comme l'outil Goulottes). */
export function SectionTitle({ title, aside, className }: { title: ReactNode; aside?: ReactNode; className?: string }) {
  return (
    <div className={cn("mb-5 flex flex-wrap items-end justify-between gap-3", className)}>
      <h2 className="relative pb-2.5 font-head text-[22px] font-bold uppercase leading-none tracking-[0.02em] text-fg sm:text-[26px]">
        {title}
        <span className="absolute bottom-0 left-0 h-[3px] w-[42px] rounded-full bg-accent" aria-hidden />
      </h2>
      {aside}
    </div>
  );
}

export function EmptyState({ icon, title, description, action }: { icon?: ReactNode; title: ReactNode; description?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-line-strong bg-surface/70 px-6 py-14 text-center">
      {icon && <div className="mb-4 grid size-16 place-items-center rounded-full bg-primary/[0.08] text-brand [&_svg]:size-7">{icon}</div>}
      <h3 className="font-head text-lg font-semibold text-fg">{title}</h3>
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
    <span
      className={cn(
        "grid size-9 shrink-0 place-items-center rounded-full bg-[linear-gradient(135deg,var(--brand-sky),var(--primary))] font-head text-[13px] font-semibold tracking-wide text-white shadow-[0_4px_12px_color-mix(in_oklab,var(--primary)_30%,transparent)]",
        className,
      )}
      aria-hidden
    >
      {letters || "?"}
    </span>
  );
}
