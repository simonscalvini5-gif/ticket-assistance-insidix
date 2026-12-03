import type { ReactNode } from "react";
import { MethodeTabs } from "@/components/decoupe/methode/methode-tabs";
import { PageHeader } from "@/components/ui/misc";
import { requireMethode } from "@/lib/auth";
import { loadAlerts } from "@/lib/decoupe/methode";
import { createClient } from "@/lib/supabase/server";

/** Espace méthode de la découpe : Bureau Méthode et administrateurs uniquement. */
export default async function DecoupeMethodeLayout({ children }: { children: ReactNode }) {
  await requireMethode();
  const supabase = await createClient();
  const alerts = await loadAlerts(supabase);
  return (
    <div>
      <PageHeader
        className="no-print"
        compact
        eyebrow="Découpe · Accès réservé Bureau Méthode"
        title="Espace méthode"
        description="Commandes de barres, planning des machines, stock, historique et réglages de la découpe."
      >
        <MethodeTabs alerts={alerts.count} />
      </PageHeader>
      {children}
    </div>
  );
}
