import type { ReactNode } from "react";
import { DecoupeHeaderText } from "@/components/decoupe/decoupe-header-text";
import { DecoupeTabs } from "@/components/decoupe/decoupe-tabs";
import { PageHeader } from "@/components/ui/misc";
import { requireUser } from "@/lib/auth";
import { loadAlerts } from "@/lib/decoupe/methode";
import { isMethodeRole } from "@/lib/permissions";
import { createClient } from "@/lib/supabase/server";

/**
 * Rubrique Découpe : deux ateliers bien séparés (goulottes, profilés) pour tout le monde,
 * plus appro, planning, stock et historique pour le Bureau Méthode et les administrateurs.
 */
export default async function DecoupeLayout({ children }: { children: ReactNode }) {
  const user = await requireUser();
  const methode = isMethodeRole(user.role);
  const alerts = methode ? await loadAlerts(await createClient()) : null;
  return (
    <div>
      <PageHeader
        className="no-print"
        compact
        eyebrow={<DecoupeHeaderText part="eyebrow" />}
        title={<DecoupeHeaderText part="title" />}
        description={<DecoupeHeaderText part="description" />}
      >
        <DecoupeTabs methode={methode} alerts={alerts?.count} />
      </PageHeader>
      {children}
    </div>
  );
}
