"use client";

import { useEffect, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";

/** En-tête collant : se resserre et prend une ombre dès que la page défile. */
export function HeaderShell({ children }: { children: ReactNode }) {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  return (
    <header
      data-scrolled={scrolled}
      className={cn(
        "group/header sticky top-0 z-40 bg-[var(--header-bg)] backdrop-blur-xl backdrop-saturate-150 transition-shadow duration-300",
        scrolled ? "shadow-[0_8px_30px_rgb(21_43_92/0.12)] dark:shadow-[0_8px_30px_rgb(0_0_0/0.45)]" : "shadow-[0_1px_0_var(--line)]",
      )}
    >
      {children}
    </header>
  );
}
