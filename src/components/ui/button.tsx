import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { LoaderCircle } from "lucide-react";
import { cn } from "@/lib/utils";

/** Boutons à angles droits : aplats francs, filets de 1 px, aucune ombre ni effet de zoom. */
const variants = {
  primary: "bg-primary text-white hover:bg-[var(--primary-hover)]",
  accent: "bg-primary text-white hover:bg-[var(--primary-hover)]",
  secondary: "border border-line-strong bg-surface text-fg hover:border-fg/45 hover:bg-sunken",
  ghost: "text-muted hover:bg-fg/[0.05] hover:text-fg",
  danger: "bg-danger text-white hover:brightness-110 dark:bg-[#b23a3a]",
  success: "bg-success text-white hover:brightness-110 dark:bg-[#1f7f53]",
  outline: "border border-line bg-transparent text-fg hover:border-fg/40",
} as const;

const sizes = {
  sm: "h-8 gap-1.5 px-3 text-[13px]",
  md: "h-10 gap-2 px-4 text-[14px]",
  lg: "h-12 gap-2.5 px-5 text-[15px]",
  xl: "h-16 gap-3 px-6 text-lg",
  icon: "size-10",
} as const;

export type ButtonVariant = keyof typeof variants;
export type ButtonSize = keyof typeof sizes;

export function buttonClasses(variant: ButtonVariant = "primary", size: ButtonSize = "md", className?: string) {
  return cn(
    "inline-flex select-none items-center justify-center whitespace-nowrap rounded-md font-medium tracking-[0.005em] transition-colors duration-150",
    "disabled:pointer-events-none disabled:opacity-45",
    variants[variant],
    sizes[size],
    className,
  );
}

type ButtonProps = ComponentProps<"button"> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  icon?: ReactNode;
};

export function Button({ variant, size, loading, icon, className, children, disabled, type = "button", ...props }: ButtonProps) {
  return (
    <button type={type} className={buttonClasses(variant, size, className)} disabled={disabled || loading} aria-busy={loading || undefined} {...props}>
      {loading ? <LoaderCircle className="size-[1.1em] animate-spin" aria-hidden /> : icon}
      {children}
    </button>
  );
}

type LinkButtonProps = ComponentProps<typeof Link> & { variant?: ButtonVariant; size?: ButtonSize; icon?: ReactNode };

export function LinkButton({ variant, size, icon, className, children, ...props }: LinkButtonProps) {
  return (
    <Link className={buttonClasses(variant, size, className)} {...props}>
      {icon}
      {children}
    </Link>
  );
}
