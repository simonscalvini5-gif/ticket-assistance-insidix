import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

/** Carte blanche arrondie, filet clair et ombre douce. */
export function Card({ className, strong, ...props }: ComponentProps<"div"> & { strong?: boolean }) {
  return <div className={cn(strong ? "glass-strong" : "glass", "rounded-2xl", className)} {...props} />;
}

/** En-tête de carte : titre en capitales, séparé par un filet. */
export function CardHeader({ className, ...props }: ComponentProps<"div">) {
  return <div className={cn("flex min-h-14 items-center justify-between gap-3 border-b border-line px-5 py-3.5 sm:px-6", className)} {...props} />;
}

export function CardTitle({ className, ...props }: ComponentProps<"h2">) {
  return <h2 className={cn("font-head text-[15.5px] font-bold uppercase tracking-[0.04em] text-fg", className)} {...props} />;
}

export function CardDescription({ className, ...props }: ComponentProps<"p">) {
  return <p className={cn("mt-1 text-sm text-muted", className)} {...props} />;
}

export function CardBody({ className, ...props }: ComponentProps<"div">) {
  return <div className={cn("px-5 py-5 sm:px-6", className)} {...props} />;
}
