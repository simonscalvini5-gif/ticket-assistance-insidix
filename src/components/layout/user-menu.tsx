"use client";

import { AnimatePresence, motion } from "framer-motion";
import { ListTodo, LogOut } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ThemeToggle } from "@/components/brand/theme";
import { Avatar } from "@/components/ui/misc";

export function UserMenu({ name, email, roleLabel, showMyTickets }: { name: string; email: string; roleLabel: string; showMyTickets?: boolean }) {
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
    <div className="relative flex items-center" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex items-center gap-3 rounded-sm py-1 pl-1 pr-1 transition-colors hover:bg-fg/[0.04] sm:pr-2"
        aria-expanded={open}
        aria-haspopup="menu"
      >
        <span className="hidden text-right sm:block">
          <span className="block max-w-44 truncate text-[13px] font-medium leading-tight text-fg">{name}</span>
          <span className="eyebrow block !text-[10px] leading-tight">{roleLabel}</span>
        </span>
        <Avatar name={name} className="size-8" />
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            role="menu"
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.12 }}
            className="glass-strong absolute right-0 top-full z-50 mt-2 w-72 rounded-xl"
          >
            <div className="border-b border-line p-4">
              <p className="text-sm font-semibold text-fg">{name}</p>
              <p className="truncate text-[13px] text-subtle">{email}</p>
              <p className="eyebrow mt-2">{roleLabel}</p>
            </div>
            {showMyTickets && (
              <Link
                href="/accueil"
                role="menuitem"
                onClick={() => setOpen(false)}
                className="flex h-11 items-center gap-2.5 border-b border-line px-4 text-sm text-fg transition-colors hover:bg-fg/[0.04]"
              >
                <ListTodo className="size-4 text-subtle" strokeWidth={1.75} /> Mes tickets
              </Link>
            )}
            <div className="border-b border-line p-4">
              <p className="eyebrow mb-2">Affichage</p>
              <ThemeToggle className="w-full" />
            </div>
            <a
              href="/auth/deconnexion"
              role="menuitem"
              className="flex h-11 items-center gap-2.5 px-4 text-sm text-danger transition-colors hover:bg-danger/[0.06]"
            >
              <LogOut className="size-4" strokeWidth={1.75} /> Se déconnecter
            </a>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
