import type { ReactNode } from "react";
import { BrandLogo } from "@/components/brand/logo";
import { Gear3DLazy } from "@/components/brand/gear-3d-lazy";
import { NetworkCanvas } from "@/components/brand/network-canvas";
import type { Appearance } from "@/lib/settings";

/**
 * Portail d'accueil (charte TDM by Insidix) : panneau bleu « réseau » avec l'engrenage 3D
 * et le message de bienvenue, formulaire sur fond blanc.
 */
export function AuthShell({ appearance, children }: { appearance: Appearance; children: ReactNode }) {
  return (
    <main className="grid min-h-dvh lg:grid-cols-[1.15fr_1fr]">
      <section className="bg-brand-gradient relative flex flex-col overflow-hidden px-6 pb-10 pt-8 text-white sm:px-10 lg:px-14 lg:py-12">
        <NetworkCanvas className="absolute inset-0 size-full" density={9} />
        <div className="relative">
          <BrandLogo variant="white" height={38} />
        </div>
        <div className="relative mx-auto my-2 h-52 w-full max-w-md sm:h-64 lg:my-6 lg:h-[24rem] lg:max-w-none">
          <Gear3DLazy color={appearance.primary_color} />
        </div>
        <div className="relative mt-auto">
          <p className="text-[13px] font-semibold uppercase tracking-[0.16em] text-accent">Atelier · Bureau Méthode</p>
          <h1 className="font-head mt-1 text-4xl font-bold leading-[1.05] sm:text-5xl">{appearance.site_name}</h1>
          <p className="mt-3 max-w-lg text-lg leading-relaxed text-white/85">{appearance.welcome_message}</p>
        </div>
      </section>
      <section className="flex items-center justify-center bg-white px-4 py-10 dark:bg-[#0a1428] sm:px-8">
        <div className="w-full max-w-md">
          <BrandLogo logoUrl={appearance.logo_url} height={44} className="mb-8 dark:hidden" />
          <div className="rounded-3xl border border-line bg-surface p-6 shadow-[0_10px_30px_rgb(21_43_92/0.08)] sm:p-8">{children}</div>
          <p className="mt-6 text-center text-xs text-subtle">
            Outil interne atelier · <span className="font-medium tracking-[0.06em] text-[#b88a00] dark:text-accent">Designed by Simon Scalvini</span>
          </p>
        </div>
      </section>
    </main>
  );
}
