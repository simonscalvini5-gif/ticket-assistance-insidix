import { BrandLogo } from "@/components/brand/logo";

/** Pied de page bleu nuit (charte TDM by Insidix). */
export function AppFooter({ siteName }: { siteName: string }) {
  return (
    <footer className="mt-16 bg-[#152b5c] text-sm text-white/75 dark:bg-[#07101f]">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-7 pb-28 sm:px-6 lg:px-8 lg:pb-7">
        <BrandLogo variant="white" height={32} />
        <div className="text-right">
          <span>Outil interne atelier · {siteName}</span>
          <span className="mt-1 block font-medium tracking-[0.06em] text-accent">Designed by Simon Scalvini</span>
        </div>
      </div>
    </footer>
  );
}
