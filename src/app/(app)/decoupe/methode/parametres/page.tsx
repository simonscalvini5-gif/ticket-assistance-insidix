import type { Metadata } from "next";
import { MachinesEditor, SectionsEditor } from "@/components/decoupe/methode/catalog-editor";
import { CutSettingsForm, OrderSettingsForm } from "@/components/decoupe/methode/settings-forms";
import { SectionTitle } from "@/components/ui/misc";
import { loadCutData } from "@/lib/decoupe/load";
import { loadOrderSettings, loadPrices } from "@/lib/decoupe/methode";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Découpe · Paramètres" };

/** Tous les réglages de la découpe : coupe, sections, machines, bons de commande. */
export default async function DecoupeParametresPage() {
  const supabase = await createClient();
  const [data, prices, orderSettings] = await Promise.all([loadCutData(supabase, { all: true }), loadPrices(supabase), loadOrderSettings(supabase)]);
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
          ["#bons", "Bons de commande"],
        ].map(([href, label]) => (
          <a key={href} href={href} className="rounded-full bg-surface px-4 py-2 font-medium text-muted ring-1 ring-line transition-colors hover:text-fg">
            {label}
          </a>
        ))}
      </nav>

      <section id="coupe" className="scroll-mt-28">
        <SectionTitle title="Réglages de coupe" aside={<p className="text-[14px] text-subtle">Valables pour toutes les sections.</p>} />
        <CutSettingsForm initial={data.settings} />
      </section>

      <section id="sections" className="scroll-mt-28">
        <SectionTitle title="Sections" aside={<p className="text-[14px] text-subtle">Profilés et goulottes coupés à l&apos;atelier, avec leur prix d&apos;achat.</p>} />
        <SectionsEditor sections={sections} defaultMinKeep={data.settings.minKeep} />
      </section>

      <section id="machines" className="scroll-mt-28">
        <SectionTitle title="Machines" aside={<p className="text-[14px] text-subtle">Liste des pièces à couper pour une machine complète.</p>} />
        <MachinesEditor machines={data.machines} sections={data.sections.map((s) => ({ id: s.id, name: s.name, family: s.family, active: s.active }))} />
      </section>

      <section id="bons" className="scroll-mt-28">
        <SectionTitle title="Bons de commande" aside={<p className="text-[14px] text-subtle">Repris automatiquement sur chaque nouveau bon.</p>} />
        <OrderSettingsForm initial={orderSettings} />
      </section>
    </div>
  );
}
