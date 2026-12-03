import type { Metadata } from "next";
import { DecoupeAtelier } from "@/components/decoupe/atelier";
import { DecoupeTabs } from "@/components/decoupe/decoupe-tabs";
import { PageHeader } from "@/components/ui/misc";
import { requireUser } from "@/lib/auth";
import { loadCutData } from "@/lib/decoupe/load";
import { loadAlerts } from "@/lib/decoupe/methode";
import { isMethodeRole } from "@/lib/permissions";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Découpe" };

/** Atelier : trouver une chute, découpe par machine, découpe sur mesure, erreur de coupe. */
export default async function DecoupePage() {
  const user = await requireUser();
  const supabase = await createClient();
  const methode = isMethodeRole(user.role);
  const [data, alerts] = await Promise.all([loadCutData(supabase), methode ? loadAlerts(supabase) : null]);
  return (
    <div>
      <PageHeader
        className="no-print"
        eyebrow="Atelier · Découpe"
        title="Profilés & goulottes"
        description="Trouvez une chute, découpez une machine ou des longueurs sur mesure : les chutes du stock sont toujours utilisées en premier."
      >
        {methode && <DecoupeTabs alerts={alerts?.count} />}
      </PageHeader>
      <DecoupeAtelier data={data} />
    </div>
  );
}
