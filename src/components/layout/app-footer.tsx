import { BrandLogo } from "@/components/brand/logo";

/** Pied de page bleu nuit : logo blanc et signature en jaune. */
export function AppFooter() {
  return (
    <footer className="mt-20 bg-[var(--footer-bg)] text-white/75">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-7 pb-24 sm:px-6 lg:px-8 lg:pb-7">
        <BrandLogo variant="white" height={30} />
        <p className="font-head text-[13px] font-semibold uppercase tracking-[0.08em] text-accent">Designed by Simon Scalvini</p>
      </div>
    </footer>
  );
}
