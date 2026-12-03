import type { Metadata } from "next";
import { SectionsEditor } from "@/components/decoupe/methode/catalog-editor";
import { SettingsBlock } from "@/components/decoupe/methode/settings-block";
import { CutSettingsForm } from "@/components/decoupe/methode/settings-forms";
import { loadCutData } from "@/lib/decoupe/load";
import { loadPrices, loadSuppliers } from "@/lib/decoupe/methode";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Découpe : coupe et sections" };

/** Réglages de coupe (valeurs par défaut) et sections (goulottes, profilés) avec leurs réglages propres. */
export default async function DecoupeSectionsSettingsPage() {
  const supabase = await createClient();
  const [data, prices, suppliers] = await Promise.all([loadCutData(supabase, { all: true }), loadPrices(supabase), loadSuppliers(supabase)]);
  const sections = data.sections.map((s) => ({
    ...s,
    supplierRef: prices[s.id]?.supplierRef ?? "",
    unitPrice: prices[s.id]?.unitPrice ?? 0,
  }));
  return (
    <div className="space-y-10">
      <SettingsBlock id="coupe" title="Réglages de coupe" description="Valeurs par défaut : chaque section peut avoir les siennes.">
        <CutSettingsForm initial={data.settings} />
      </SettingsBlock>
      <SettingsBlock
        id="sections"
        title="Sections"
        description="Goulottes et profilés coupés à l'atelier : icône (carré ou rectangle), longueur de barre, alerte, prix et fournisseur."
      >
        <SectionsEditor
          sections={sections}
          suppliers={suppliers}
          defaults={{ minKeep: data.settings.minKeep, barLength: data.settings.barLength, alertThreshold: data.settings.alertThreshold }}
        />
      </SettingsBlock>
    </div>
  );
}
