import type { ComponentProps, CSSProperties } from "react";
import { cn } from "@/lib/utils";
import { STATUS_META, type TicketStatus } from "@/lib/tickets/status";
import { DynamicIcon } from "./dynamic-icon";

export function Badge({ className, ...props }: ComponentProps<"span">) {
  return (
    <span
      className={cn("inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset", className)}
      {...props}
    />
  );
}

export function StatusBadge({ status, className, size = "sm" }: { status: TicketStatus; className?: string; size?: "sm" | "lg" }) {
  const meta = STATUS_META[status];
  return (
    <Badge className={cn(meta.badge, size === "lg" && "px-3.5 py-1.5 text-sm", className)}>
      <span className={cn("size-2 rounded-full", meta.dot, status === "nouveau" && "animate-pulse")} aria-hidden />
      {meta.label}
    </Badge>
  );
}

function tinted(color: string): CSSProperties {
  return {
    backgroundColor: `color-mix(in oklab, ${color} 14%, transparent)`,
    color: `color-mix(in oklab, ${color} 78%, var(--fg))`,
    ["--tw-ring-color" as string]: `color-mix(in oklab, ${color} 35%, transparent)`,
  };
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
    <Badge className={cn(size === "lg" && "px-3.5 py-1.5 text-sm", className)} style={tinted(criticality.color)}>
      <span className="size-2 rounded-full" style={{ backgroundColor: criticality.color }} aria-hidden />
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
    <Badge className={className} style={tinted(type.color)}>
      <DynamicIcon name={type.icon} className="size-3.5" />
      {type.label}
    </Badge>
  );
}
