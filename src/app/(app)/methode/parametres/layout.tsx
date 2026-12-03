import type { ReactNode } from "react";
import { SettingsNav } from "@/components/settings/settings-nav";
import { PageHeader } from "@/components/ui/misc";
import { can, requireMethode } from "@/lib/auth";

export default async function SettingsLayout({ children }: { children: ReactNode }) {
  // Bureau Méthode : réglages de la découpe ; droit « Paramètres » en plus : tous les autres réglages (chaque page vérifie son droit)
  const user = await requireMethode();
  return (
    <div>
      <PageHeader eyebrow="Bureau Méthode · Réglages" title="Paramètres" description="Tous les réglages du site au même endroit : tickets, indicateurs et découpe. Chaque modification est appliquée immédiatement." />
      <div className="grid gap-6 lg:grid-cols-[240px_minmax(0,1fr)] lg:gap-10">
        <aside className="lg:sticky lg:top-24 lg:self-start">
          <SettingsNav full={can(user, "access_settings")} />
        </aside>
        <div className="min-w-0 space-y-6">{children}</div>
      </div>
    </div>
  );
}
