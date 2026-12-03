"use client";

import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";

/**
 * Duo de machines TDM à droite du bandeau : la CP3 XL et la CP3 côte à côte, posées sur un même sol
 * lumineux, sans se chevaucher. Ombres au sol, apparition en glissé et effet de profondeur qui suit la souris
 * (la XL bouge un peu moins que la CP3).
 */
export function HeroMachines({ compact }: { compact?: boolean }) {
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
    <div ref={ref} aria-hidden className="pointer-events-none absolute inset-0 z-0 mx-auto hidden max-w-7xl select-none md:block">
      <div
        className={cn(
          "absolute bottom-4 right-4 flex items-end gap-8 sm:right-6 lg:right-8 xl:gap-10",
          compact ? "h-[140px] lg:h-[160px]" : "h-[175px] lg:h-[205px]",
        )}
      >
        {/* Halo lumineux commun derrière les deux machines */}
        <span className="absolute -inset-x-12 -bottom-6 top-[12%] rounded-[50%] bg-[radial-gradient(closest-side,rgba(126,176,255,.24),rgba(126,176,255,0))] blur-xl" />
        {/* Sol commun : les deux machines posées sur la même ligne */}
        <span className="absolute -bottom-2.5 -left-8 -right-8 h-7 rounded-[50%] bg-[radial-gradient(closest-side,rgba(5,16,45,.5),rgba(5,16,45,0))]" />
        <span className="absolute -left-4 -right-4 bottom-0 h-px bg-[linear-gradient(90deg,transparent,rgba(255,255,255,.28),transparent)]" />
        <Machine src="/img/machine-compact3-xl.webp" depth={0.7} delay={140} className="relative hidden h-[76%] lg:block" />
        <Machine src="/img/machine-compact3.webp" depth={1} delay={0} className="relative h-full" />
      </div>
    </div>
  );
}

function Machine({ src, depth, delay, className }: { src: string; depth: number; delay: number; className?: string }) {
  return (
    <div
      className={cn("transition-transform duration-500 ease-out", className)}
      style={{ transform: `translate(calc(var(--px, 0px) * ${depth}), calc(var(--py, 0px) * ${depth}))` }}
    >
      {/* Ombre au sol */}
      <span className="absolute -bottom-1.5 left-1/2 h-5 w-[86%] -translate-x-1/2 rounded-[50%] bg-[radial-gradient(closest-side,rgba(5,16,45,.6),rgba(5,16,45,0))]" />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src}
        alt=""
        className="animate-hero-in relative h-full w-auto drop-shadow-[0_18px_28px_rgba(5,16,45,.45)]"
        style={{ animationDelay: `${delay}ms` }}
      />
    </div>
  );
}
