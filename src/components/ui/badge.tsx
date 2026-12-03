import type { ComponentProps, CSSProperties } from "react";
import { cn } from "@/lib/utils";
import { STATUS_META, type TicketStatus } from "@/lib/tickets/status";
import { DynamicIcon } from "./dynamic-icon";

/** Étiquette rectangulaire à filet fin. */
export function Badge({ className, ...props }: ComponentProps<"span">) {
  return (
    <span
      className={cn(
        "inline-flex h-6 items-center gap-1.5 whitespace-nowrap rounded-sm border border-line px-2 text-[12px] font-medium text-fg",
        className,
      )}
      {...props}
    />
  );
}

/** Pastille carrée de couleur (statut, criticité, type). */
export function Swatch({ color, className, pulse }: { color: string; className?: string; pulse?: boolean }) {
  return <span className={cn("inline-block size-[7px] shrink-0", pulse && "animate-blink", className)} style={{ backgroundColor: color }} aria-hidden />;
}

/** Statut : pastille carrée + libellé en capitales à chasse fixe. */
export function StatusBadge({ status, className, size = "sm" }: { status: TicketStatus; className?: string; size?: "sm" | "lg" }) {
  const meta = STATUS_META[status];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-2 whitespace-nowrap rounded-sm border font-mono font-medium uppercase tracking-[0.08em]",
        meta.badge,
        size === "lg" ? "h-8 px-3 text-[12px]" : "h-6 px-2 text-[10.5px]",
        className,
      )}
    >
      <Swatch color={meta.color} pulse={status === "nouveau"} />
      {meta.label}
    </span>
  );
}

function outlined(color: string): CSSProperties {
  return { borderColor: `color-mix(in oklab, ${color} 45%, transparent)` };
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
    <Badge className={cn(size === "lg" && "h-8 px-3 text-[13px]", className)} style={outlined(criticality.color)}>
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
    <Badge className={cn("text-muted", className)}>
      <DynamicIcon name={type.icon} className="size-3.5" style={{ color: type.color }} />
      {type.label}
    </Badge>
  );
}
