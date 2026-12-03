import type { Metadata } from "next";
import { MachinesEditor, SectionsEditor, SuppliersEditor } from "@/components/decoupe/methode/catalog-editor";
import { CutSettingsForm, OrderSettingsForm } from "@/components/decoupe/methode/settings-forms";
import { SectionTitle } from "@/components/ui/misc";
import { loadCutData } from "@/lib/decoupe/load";
import { loadOrderSettings, loadPrices, loadSuppliers } from "@/lib/decoupe/methode";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Découpe · Paramètres" };

/** Tous les réglages de la découpe : coupe, sections, machines, bons de commande. */
export default async function DecoupeParametresPage() {
  const supabase = await createClient();
  const [data, prices, orderSettings, suppliers] = await Promise.all([
    loadCutData(supabase, { all: true }),
    loadPrices(supabase),
    loadOrderSettings(supabase),
    loadSuppliers(supabase),
  ]);
  const defaultSupplier = suppliers.find((x) => x.active)?.id;
  const sectionCounts: Record<string, number> = {};
  for (const sec of data.sections) {
    const id = sec.supplierId ?? defaultSupplier;
    if (id) sectionCounts[id] = (sectionCounts[id] ?? 0) + 1;
  }
  const sections = data.sections.map((s) => ({
    ...s,
    supplierRef: prices[s.id]?.supplierRef ?? "",
    unitPrice: prices[s.id]?.unitPrice ?? 0,
  }));

  return (
    <div className="space-y-14">
      <nav aria-label="Rubriques" className="no-print flex flex-wrap gap-2 text-[14px]">
        {[
          ["#coupe", "Réglages de coupe"],
          ["#sections", "Sections"],
          ["#machines", "Machines"],
          ["#fournisseurs", "Fournisseurs"],
          ["#bons", "Bons de commande"],
        ].map(([href, label]) => (
          <a key={href} href={href} className="rounded-full bg-surface px-4 py-2 font-medium text-muted ring-1 ring-line transition-colors hover:text-fg">
            {label}
          </a>
        ))}
      </nav>

      <section id="coupe" className="scroll-mt-28">
        <SectionTitle title="Réglages de coupe" aside={<p className="text-[14px] text-subtle">Valeurs par défaut : chaque section peut avoir les siennes.</p>} />
        <CutSettingsForm initial={data.settings} />
      </section>

      <section id="sections" className="scroll-mt-28">
        <SectionTitle title="Sections" aside={<p className="text-[14px] text-subtle">Profilés et goulottes coupés à l&apos;atelier, avec leur prix d&apos;achat.</p>} />
        <SectionsEditor
          sections={sections}
          suppliers={suppliers}
          defaults={{ minKeep: data.settings.minKeep, barLength: data.settings.barLength, alertThreshold: data.settings.alertThreshold }}
        />
      </section>

      <section id="machines" className="scroll-mt-28">
        <SectionTitle title="Machines" aside={<p className="text-[14px] text-subtle">Liste des pièces à couper pour une machine complète.</p>} />
        <MachinesEditor machines={data.machines} sections={data.sections.map((s) => ({ id: s.id, name: s.name, family: s.family, active: s.active }))} />
      </section>

      <section id="fournisseurs" className="scroll-mt-28">
        <SectionTitle title="Fournisseurs" aside={<p className="text-[14px] text-subtle">Un bon de commande par fournisseur. Le premier est utilisé par défaut.</p>} />
        <SuppliersEditor suppliers={suppliers} sectionCounts={sectionCounts} />
      </section>

      <section id="bons" className="scroll-mt-28">
        <SectionTitle title="Bons de commande" aside={<p className="text-[14px] text-subtle">Repris automatiquement sur chaque nouveau bon.</p>} />
        <OrderSettingsForm initial={orderSettings} />
      </section>
    </div>
  );
}
