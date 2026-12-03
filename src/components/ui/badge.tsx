import type { ComponentProps, CSSProperties } from "react";
import { cn } from "@/lib/utils";
import { STATUS_META, type TicketStatus } from "@/lib/tickets/status";
import { DynamicIcon } from "./dynamic-icon";

/** Étiquette en pilule, fond doux. */
export function Badge({ className, ...props }: ComponentProps<"span">) {
  return (
    <span
      className={cn(
        "inline-flex h-[26px] items-center gap-1.5 whitespace-nowrap rounded-full border border-line bg-surface px-2.5 text-[12.5px] font-medium text-fg",
        className,
      )}
      {...props}
    />
  );
}

/** Pastille ronde de couleur (statut, criticité, type). */
export function Swatch({ color, className, pulse }: { color: string; className?: string; pulse?: boolean }) {
  return <span className={cn("inline-block size-[7px] shrink-0 rounded-full", pulse && "pulse-dot", className)} style={{ backgroundColor: color }} aria-hidden />;
}

/** Fond et texte teintés d'une couleur (lisibles en clair comme en sombre). */
export function tint(color: string): CSSProperties {
  return {
    backgroundColor: `color-mix(in oklab, ${color} 13%, transparent)`,
    borderColor: `color-mix(in oklab, ${color} 28%, transparent)`,
    color: `color-mix(in oklab, ${color} 72%, var(--fg))`,
  };
}

/** Statut : pilule teintée avec pastille, libellé en capitales. */
export function StatusBadge({ status, className, size = "sm" }: { status: TicketStatus; className?: string; size?: "sm" | "lg" }) {
  const meta = STATUS_META[status];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-2 whitespace-nowrap rounded-full border font-head font-semibold uppercase tracking-[0.06em]",
        size === "lg" ? "h-8 px-3.5 text-[13px]" : "h-[26px] px-2.5 text-[11.5px]",
        className,
      )}
      style={tint(meta.color)}
    >
      <Swatch color={meta.color} pulse={status === "nouveau"} />
      {meta.label}
    </span>
  );
}

export function CriticalityBadge({
  criticality,
  className,
  size = "sm",
}: {
  criticality: { label: string; color: string; emoji?: string | null } | null | undefined;
  className?: string;
  size?: "sm" | "lg";
}) {
  if (!criticality) return null;
  return (
    <Badge className={cn("font-semibold", size === "lg" && "h-8 px-3.5 text-[13px]", className)} style={tint(criticality.color)}>
      <Swatch color={criticality.color} />
      {criticality.label}
    </Badge>
  );
}

export function TypeBadge({
  type,
  className,
}: {
  type: { label: string; color: string; icon: string } | null | undefined;
  className?: string;
}) {
  if (!type) return null;
  return (
    <Badge className={cn("bg-sunken text-muted", className)}>
      <DynamicIcon name={type.icon} className="size-3.5" style={{ color: type.color }} />
      {type.label}
    </Badge>
  );
}
