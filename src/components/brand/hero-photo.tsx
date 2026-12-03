"use client";

import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";

/**
 * Photo de machine TDM posée à droite du bandeau, avec ombre portée,
 * reflet au sol et léger effet de profondeur qui suit la souris.
 */
export function HeroPhoto({ src, className }: { src: string; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    const hero = el?.closest("[data-hero]") as HTMLElement | null;
    if (!el || !hero || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const onMove = (e: PointerEvent) => {
      const r = hero.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - 0.5;
      const y = (e.clientY - r.top) / r.height - 0.5;
      el.style.setProperty("--px", `${(-x * 18).toFixed(1)}px`);
      el.style.setProperty("--py", `${(-y * 12).toFixed(1)}px`);
    };
    const onLeave = () => {
      el.style.setProperty("--px", "0px");
      el.style.setProperty("--py", "0px");
    };
    hero.addEventListener("pointermove", onMove);
    hero.addEventListener("pointerleave", onLeave);
    return () => {
      hero.removeEventListener("pointermove", onMove);
      hero.removeEventListener("pointerleave", onLeave);
    };
  }, []);

  return (
    <div
      ref={ref}
      aria-hidden
      className={cn(
        "pointer-events-none absolute bottom-0 right-[4%] z-0 hidden select-none transition-transform duration-500 ease-out md:block",
        "[transform:translate(var(--px,0px),var(--py,0px))]",
        className,
      )}
    >
      {/* Ombre au sol */}
      <span className="absolute -bottom-1 left-1/2 h-6 w-[78%] -translate-x-1/2 rounded-[50%] bg-[radial-gradient(closest-side,rgba(5,16,45,.55),rgba(5,16,45,0))]" />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt="" className="animate-hero-in relative h-full w-auto drop-shadow-[0_30px_40px_rgba(5,16,45,.55)]" />
    </div>
  );
}
