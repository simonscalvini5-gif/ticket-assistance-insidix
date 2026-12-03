/** Pied de page discret : filet, mentions techniques. */
export function AppFooter({ siteName }: { siteName: string }) {
  return (
    <footer className="mt-16 border-t border-line">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-5 pb-24 sm:px-6 lg:px-8 lg:pb-5">
        <p className="eyebrow">
          {siteName} <span className="mx-1.5 text-line-strong">/</span> Outil interne atelier
        </p>
        <p className="eyebrow">
          Designed by <span className="text-fg">Simon Scalvini</span>
        </p>
      </div>
    </footer>
  );
}
