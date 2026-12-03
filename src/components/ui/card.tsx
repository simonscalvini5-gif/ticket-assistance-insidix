import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

/** Panneau à angles droits, filet de 1 px. */
export function Card({ className, strong, ...props }: ComponentProps<"div"> & { strong?: boolean }) {
  return <div className={cn(strong ? "glass-strong" : "glass", "rounded-xl", className)} {...props} />;
}

/** En-tête de panneau : titre en capitales techniques, séparé par un filet. */
export function CardHeader({ className, ...props }: ComponentProps<"div">) {
  return <div className={cn("flex min-h-12 items-center justify-between gap-3 border-b border-line px-5 py-3 sm:px-6", className)} {...props} />;
}

export function CardTitle({ className, ...props }: ComponentProps<"h2">) {
  return <h2 className={cn("font-mono text-[11.5px] font-medium uppercase tracking-[0.12em] text-muted", className)} {...props} />;
}

export function CardDescription({ className, ...props }: ComponentProps<"p">) {
  return <p className={cn("mt-1 text-sm text-muted", className)} {...props} />;
}

export function CardBody({ className, ...props }: ComponentProps<"div">) {
  return <div className={cn("px-5 py-5 sm:px-6", className)} {...props} />;
}
