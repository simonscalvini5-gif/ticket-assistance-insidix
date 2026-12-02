import type { ReactNode } from "react";
import { BrandLogo } from "@/components/brand/logo";
import { Gear3DLazy } from "@/components/brand/gear-3d-lazy";
import type { Appearance } from "@/lib/settings";

/** Portail d'accueil : engrenage 3D + message de bienvenue, formulaire dans une carte en verre. */
export function AuthShell({ appearance, children }: { appearance: Appearance; children: ReactNode }) {
  return (
    <main className="relative mx-auto grid min-h-dvh max-w-7xl items-center gap-6 px-4 py-8 lg:grid-cols-[1.1fr_1fr] lg:gap-12 lg:px-10">
      <section className="flex flex-col items-center text-center lg:items-start lg:text-left">
        <BrandLogo logoUrl={appearance.logo_url} siteName={appearance.site_name} size={52} />
        <div className="relative my-2 h-56 w-full max-w-md sm:h-72 lg:my-6 lg:h-[26rem] lg:max-w-none">
          <Gear3DLazy color={appearance.primary_color} logoUrl={appearance.logo_url || "/logo-tdm.png"} />
        </div>
        <h1 className="text-4xl font-extrabold tracking-tight text-fg sm:text-5xl">
          <span className="text-brand-gradient">Bonjour</span> 👋
        </h1>
        <p className="mt-3 max-w-lg text-lg leading-relaxed text-muted">{appearance.welcome_message}</p>
      </section>
      <section className="w-full">
        <div className="glass-strong mx-auto w-full max-w-md rounded-4xl p-6 sm:p-9">{children}</div>
      </section>
    </main>
  );
}
