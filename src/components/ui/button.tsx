import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { LoaderCircle } from "lucide-react";
import { cn } from "@/lib/utils";

const variants = {
  primary: "bg-brand text-white hover:bg-brand-deep hover:shadow-[0_8px_20px_rgb(31_63_132/0.25)]",
  accent: "bg-accent text-[#1f2a44] hover:brightness-105 hover:shadow-[0_10px_24px_-8px_rgb(242_183_5/0.6)]",
  secondary: "border border-[#cfd7e6] bg-surface text-fg hover:border-brand hover:text-brand dark:border-line",
  ghost: "text-muted hover:text-fg hover:bg-fg/5",
  danger: "bg-rose-600 text-white shadow-[0_12px_30px_-12px_rgb(225_29_72)] hover:bg-rose-500",
  success: "bg-emerald-600 text-white shadow-[0_12px_30px_-12px_rgb(5_150_105)] hover:bg-emerald-500",
  outline: "border border-line bg-transparent text-fg hover:bg-fg/5",
} as const;

const sizes = {
  sm: "h-9 px-3 text-sm gap-1.5 rounded-xl",
  md: "h-11 px-5 text-[15px] gap-2 rounded-[14px]",
  lg: "h-14 px-7 text-base gap-2.5 rounded-[14px]",
  xl: "h-20 px-8 text-xl gap-3 rounded-2xl",
  icon: "h-11 w-11 rounded-[14px]",
} as const;

export type ButtonVariant = keyof typeof variants;
export type ButtonSize = keyof typeof sizes;

export function buttonClasses(variant: ButtonVariant = "primary", size: ButtonSize = "md", className?: string) {
  return cn(
    "inline-flex select-none items-center justify-center font-medium whitespace-nowrap transition-all duration-200",
    "disabled:pointer-events-none disabled:opacity-50 active:scale-[0.98]",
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
      {loading ? <LoaderCircle className="size-[1.15em] animate-spin" aria-hidden /> : icon}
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
