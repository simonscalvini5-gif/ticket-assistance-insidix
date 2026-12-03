import type { ReactNode } from "react";
import { BrandLogo } from "@/components/brand/logo";
import { NetworkCanvas } from "@/components/brand/network-canvas";
import type { Appearance } from "@/lib/settings";

/** Portail de connexion : panneau sombre (fond réseau discret) à gauche, formulaire sobre à droite. */
export function AuthShell({ appearance, children }: { appearance: Appearance; children: ReactNode }) {
  return (
    <main className="grid min-h-dvh bg-bg lg:grid-cols-[1.1fr_1fr]">
      <section className="bg-hero relative flex min-h-56 flex-col justify-between overflow-hidden px-6 pb-8 pt-6 text-white sm:px-10 lg:px-12 lg:py-10">
        <NetworkCanvas className="absolute inset-0 size-full opacity-60" density={10} />
        <div className="relative">
          <BrandLogo variant="white" height={30} />
        </div>
        <div className="relative mt-10">
          <h1 className="text-[34px] font-semibold leading-[1.05] tracking-[-0.03em] sm:text-[46px]">{appearance.site_name}</h1>
          <p className="mt-3 max-w-lg text-[15px] leading-relaxed text-white/70 sm:text-base">{appearance.welcome_message}</p>
        </div>
      </section>

      <section className="flex items-center justify-center px-4 py-10 sm:px-8">
        <div className="w-full max-w-[420px]">
          <BrandLogo logoUrl={appearance.logo_url} height={34} className="mb-8 hidden dark:hidden lg:block" />
          <div className="glass rounded-xl p-6 sm:p-8">{children}</div>
          <p className="eyebrow mt-6 text-right">Designed by Simon Scalvini</p>
        </div>
      </section>
    </main>
  );
}
