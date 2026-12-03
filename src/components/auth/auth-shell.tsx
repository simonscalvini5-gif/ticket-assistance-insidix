import type { ReactNode } from "react";
import { BrandLogo } from "@/components/brand/logo";
import { Gear3DLazy } from "@/components/brand/gear-3d-lazy";
import { NetworkCanvas } from "@/components/brand/network-canvas";
import type { Appearance } from "@/lib/settings";

/**
 * Portail de connexion : pupitre sombre quadrillé (réseau + engrenage filaire)
 * à gauche, formulaire sobre à droite.
 */
export function AuthShell({ appearance, children }: { appearance: Appearance; children: ReactNode }) {
  return (
    <main className="grid min-h-dvh bg-bg lg:grid-cols-[1.1fr_1fr]">
      <section className="bg-hero relative flex flex-col overflow-hidden px-6 pb-8 pt-6 text-white sm:px-10 lg:px-12 lg:py-10">
        <NetworkCanvas className="absolute inset-0 size-full opacity-70" density={10} />
        <div className="relative flex items-center justify-between gap-4">
          <BrandLogo variant="white" height={30} />
          <span className="hidden items-center gap-2 font-mono text-[10.5px] uppercase tracking-[0.14em] text-white/55 sm:inline-flex">
            <span className="animate-blink inline-block size-[6px] bg-[#35b57a]" aria-hidden />
            Service en ligne
          </span>
        </div>

        <div className="relative mx-auto my-4 hidden h-60 w-full max-w-md sm:block lg:my-6 lg:h-[22rem] lg:max-w-none">
          <span className="absolute left-0 top-0 font-mono text-[10px] uppercase tracking-[0.14em] text-white/35">Fig. 01 — Transmission</span>
          <Gear3DLazy />
        </div>

        <div className="relative mt-6 sm:mt-auto">
          <p className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.16em] text-white/55">
            <span className="inline-block size-[5px] bg-accent" aria-hidden />
            Atelier · Bureau Méthode
          </p>
          <h1 className="mt-3 text-[34px] font-semibold leading-[1.05] tracking-[-0.03em] sm:text-[46px]">{appearance.site_name}</h1>
          <p className="mt-3 max-w-lg text-[15px] leading-relaxed text-white/70 sm:text-base">{appearance.welcome_message}</p>
        </div>
      </section>

      <section className="flex items-center justify-center px-4 py-10 sm:px-8">
        <div className="w-full max-w-[420px]">
          <BrandLogo logoUrl={appearance.logo_url} height={34} className="mb-8 hidden dark:hidden lg:block" />
          <div className="glass hud rounded-xl p-6 sm:p-8">{children}</div>
          <p className="eyebrow mt-6 flex flex-wrap items-center justify-between gap-2">
            <span>Outil interne atelier</span>
            <span>Designed by Simon Scalvini</span>
          </p>
        </div>
      </section>
    </main>
  );
}
