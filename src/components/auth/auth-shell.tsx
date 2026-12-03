import type { ReactNode } from "react";
import { BrandLogo } from "@/components/brand/logo";
import type { Appearance } from "@/lib/settings";

/** Portail de connexion : plein écran en dégradé bleu, carte claire centrée avec le logo. */
export function AuthShell({ appearance, children }: { appearance: Appearance; children: ReactNode }) {
  return (
    <main className="bg-login grid min-h-dvh place-items-center px-4 py-10">
      <div className="w-full max-w-[400px]">
        <div className="animate-rise rounded-[18px] bg-surface p-7 shadow-[0_24px_60px_rgb(0_0_0/0.35)] sm:p-[34px]">
          <BrandLogo logoUrl={appearance.logo_url} height={44} className="mb-6 dark:hidden" />
          <BrandLogo variant="white" height={44} className="mb-6 hidden dark:block" />
          {children}
        </div>
        <p className="mt-5 text-center text-[12px] font-medium uppercase tracking-[0.1em] text-white/55">Designed by Simon Scalvini</p>
      </div>
    </main>
  );
}
