import type { ReactNode } from "react";
import { SettingsNav } from "@/components/settings/settings-nav";
import { PageHeader } from "@/components/ui/misc";
import { requirePermission } from "@/lib/auth";

export default async function SettingsLayout({ children }: { children: ReactNode }) {
  await requirePermission("access_settings");
  return (
    <div>
      <PageHeader eyebrow="Bureau Méthode · Réglages" title="Paramètres" description="Tout se règle ici, sans toucher au code. Chaque modification est enregistrée et appliquée immédiatement." />
      <div className="grid gap-6 lg:grid-cols-[240px_minmax(0,1fr)] lg:gap-10">
        <aside className="lg:sticky lg:top-24 lg:self-start">
          <SettingsNav />
        </aside>
        <div className="min-w-0 space-y-6">{children}</div>
      </div>
    </div>
  );
}
