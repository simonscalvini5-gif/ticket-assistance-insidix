"use client";

import { Moon, Sun, Monitor } from "lucide-react";
import { ThemeProvider as NextThemes, useTheme } from "next-themes";
import { useEffect, useState, type ReactNode } from "react";
import { Toaster } from "sonner";
import { cn } from "@/lib/utils";

export function ThemeProvider({ children }: { children: ReactNode }) {
  return (
    <NextThemes attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
      {children}
      <ThemedToaster />
    </NextThemes>
  );
}

function ThemedToaster() {
  const { resolvedTheme } = useTheme();
  return (
    <Toaster
      position="top-center"
      closeButton
      theme={resolvedTheme === "dark" ? "dark" : "light"}
      toastOptions={{
        classNames: {
          toast: "!rounded-sm !border !border-line !bg-surface-strong !text-fg !font-sans !text-[14px] !shadow-[var(--shadow-deep)]",
          success: "!border-l-2 !border-l-success [&_[data-icon]]:!text-success",
          error: "!border-l-2 !border-l-danger [&_[data-icon]]:!text-danger",
          warning: "!border-l-2 !border-l-warning [&_[data-icon]]:!text-warning",
          info: "!border-l-2 !border-l-[var(--primary)] [&_[data-icon]]:!text-brand",
          closeButton: "!rounded-sm !border-line !bg-surface !text-subtle",
        },
      }}
    />
  );
}

/** Sélecteur clair / sombre / automatique. */
export function ThemeToggle({ className }: { className?: string }) {
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => setMounted(true), []);
  const options = [
    { value: "light", label: "Clair", icon: Sun },
    { value: "dark", label: "Sombre", icon: Moon },
    { value: "system", label: "Auto", icon: Monitor },
  ];
  return (
    <div className={cn("inline-flex rounded-sm border border-line bg-sunken p-0.5", className)} role="radiogroup" aria-label="Thème">
      {options.map((o) => {
        const active = mounted && theme === o.value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => setTheme(o.value)}
            className={cn(
              "inline-flex flex-1 items-center justify-center gap-1.5 rounded-[1px] px-3 py-1.5 text-[13px] font-medium transition-colors",
              active ? "bg-surface-strong text-fg shadow-[0_0_0_1px_var(--line-strong)]" : "text-subtle hover:text-fg",
            )}
          >
            <o.icon className="size-3.5" strokeWidth={1.75} aria-hidden />
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
