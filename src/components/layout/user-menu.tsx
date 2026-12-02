"use client";

import { AnimatePresence, motion } from "framer-motion";
import { ChevronDown, LogOut } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { ThemeToggle } from "@/components/brand/theme";
import { Avatar } from "@/components/ui/misc";

export function UserMenu({ name, email, roleLabel }: { name: string; email: string; roleLabel: string }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex items-center gap-2.5 rounded-2xl p-1.5 pr-2.5 transition hover:bg-fg/5"
        aria-expanded={open}
        aria-haspopup="menu"
      >
        <Avatar name={name} />
        <span className="hidden text-left sm:block">
          <span className="block max-w-40 truncate text-sm font-semibold text-fg">{name}</span>
          <span className="block text-xs text-subtle">{roleLabel}</span>
        </span>
        <ChevronDown className="hidden size-4 text-subtle sm:block" />
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            role="menu"
            initial={{ opacity: 0, y: -6, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.97 }}
            transition={{ duration: 0.15 }}
            className="glass-strong absolute right-0 top-full z-50 mt-2 w-72 origin-top-right rounded-3xl p-4"
          >
            <div className="mb-4">
              <p className="font-semibold text-fg">{name}</p>
              <p className="truncate text-sm text-subtle">{email}</p>
              <p className="mt-1 inline-block rounded-full bg-brand/10 px-2 py-0.5 text-xs font-semibold text-brand">{roleLabel}</p>
            </div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-subtle">Affichage</p>
            <ThemeToggle className="w-full justify-between" />
            <a
              href="/auth/deconnexion"
              role="menuitem"
              className="mt-4 flex h-11 items-center justify-center gap-2 rounded-2xl bg-rose-500/10 text-sm font-semibold text-rose-700 transition hover:bg-rose-500/15 dark:text-rose-300"
            >
              <LogOut className="size-4" /> Se déconnecter
            </a>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
