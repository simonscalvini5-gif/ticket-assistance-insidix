import type { Metadata } from "next";
import { SuppliersEditor } from "@/components/decoupe/methode/catalog-editor";
import { SettingsBlock } from "@/components/decoupe/methode/settings-block";
import { OrderSettingsForm } from "@/components/decoupe/methode/settings-forms";
import { loadCutData } from "@/lib/decoupe/load";
import { loadOrderSettings, loadSuppliers } from "@/lib/decoupe/methode";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Découpe : fournisseurs et bons" };

/** Fournisseurs des barres et réglages repris sur chaque bon de commande. */
export default async function DecoupeOrdersSettingsPage() {
  const supabase = await createClient();
  const [data, orderSettings, suppliers] = await Promise.all([loadCutData(supabase, { all: true }), loadOrderSettings(supabase), loadSuppliers(supabase)]);
  const defaultSupplier = suppliers.find((x) => x.active)?.id;
  const sectionCounts: Record<string, number> = {};
  for (const sec of data.sections) {
    const id = sec.supplierId ?? defaultSupplier;
    if (id) sectionCounts[id] = (sectionCounts[id] ?? 0) + 1;
  }
  return (
    <div className="space-y-10">
      <SettingsBlock id="fournisseurs" title="Fournisseurs" description="Un bon de commande par fournisseur. Le fournisseur « par défaut » sert pour les sections sans fournisseur.">
        <SuppliersEditor suppliers={suppliers} sectionCounts={sectionCounts} />
      </SettingsBlock>
      <SettingsBlock id="bons" title="Bons de commande" description="Repris automatiquement sur chaque nouveau bon.">
        <OrderSettingsForm initial={orderSettings} />
      </SettingsBlock>
    </div>
  );
}
