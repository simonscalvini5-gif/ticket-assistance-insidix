"use client";

import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";

/**
 * Duo de machines TDM posé à droite du bandeau : la CP3 XL en retrait, la CP3 au premier plan.
 * Ombres au sol, apparition en glissé et effet de profondeur qui suit la souris
 * (la machine du fond bouge moins que celle de devant).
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
      <div className={cn("absolute bottom-3 right-4 flex items-end sm:right-6 lg:right-8", compact ? "h-[150px] lg:h-[170px]" : "h-[180px] lg:h-[215px]")}>
        <Machine
          src="/img/machine-compact3-xl.webp"
          depth={0.55}
          delay={140}
          className="relative z-0 -mr-8 hidden h-[72%] lg:block"
        />
        <Machine src="/img/machine-compact3.webp" depth={1} delay={0} className="relative z-10 h-full" />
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
      <span className="absolute -bottom-1 left-1/2 h-6 w-[80%] -translate-x-1/2 rounded-[50%] bg-[radial-gradient(closest-side,rgba(5,16,45,.55),rgba(5,16,45,0))]" />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src}
        alt=""
        className="animate-hero-in relative h-full w-auto drop-shadow-[0_30px_40px_rgba(5,16,45,.55)]"
        style={{ animationDelay: `${delay}ms` }}
      />
    </div>
  );
}
