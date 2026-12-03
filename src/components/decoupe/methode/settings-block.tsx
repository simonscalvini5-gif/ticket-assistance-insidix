import type { ReactNode } from "react";

/** Bloc titré d'une page de paramètres de la découpe (l'éditeur fournit sa propre carte). */
export function SettingsBlock({ id, title, description, children }: { id?: string; title: string; description: ReactNode; children: ReactNode }) {
  return (
    <section id={id} className="scroll-mt-28">
      <h2 className="font-head text-[19px] font-semibold text-fg">{title}</h2>
      <p className="mb-3 mt-1 max-w-2xl text-[13px] text-muted">{description}</p>
      {children}
    </section>
  );
}
