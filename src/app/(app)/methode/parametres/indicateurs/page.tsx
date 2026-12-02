import type { Metadata } from "next";
import { IndicatorSettingsForm } from "@/components/settings/indicator-settings-form";
import { ListEditor } from "@/components/settings/list-editor";
import { requirePermission } from "@/lib/auth";
import { getIndicatorSettings } from "@/lib/indicators/load";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Indicateurs Méthodes" };

const LISTS = [
  { list: "version", title: "Versions", description: "Versions des machines (filtres, saisie des documents, contrôles, NC et tickets)." },
  { list: "anomaly_cause", title: "Causes premières – anomalies", description: "Colonnes d'anomalies des contrôles qualité (Pareto et graphique empilé)." },
  { list: "nc_cause", title: "Causes premières – NC", description: "Cause première d'une non-conformité (Pareto des NC)." },
  { list: "nc_origin", title: "Origines NC", description: "Où la non-conformité a été détectée." },
  { list: "service", title: "Services demandeurs", description: "Service à l'origine d'une demande (tickets et demandes saisies)." },
] as const;

export default async function IndicatorSettingsPage() {
  await requirePermission("access_settings");
  const supabase = await createClient();
  const [settings, refs] = await Promise.all([getIndicatorSettings(supabase), supabase.from("ref_items").select("id, list, label, hidden").order("position")]);
  return (
    <>
      <IndicatorSettingsForm settings={settings} />
      <p className="text-sm text-muted">La liste des <strong>machines</strong> se règle dans « Listes de l&apos;atelier › Machines ».</p>
      {LISTS.map((l) => (
        <ListEditor
          key={l.list}
          table="ref_items"
          field="label"
          extra={{ list: l.list }}
          title={l.title}
          description={l.description}
          items={(refs.data ?? []).filter((r) => r.list === l.list).map((r) => ({ id: r.id, name: r.label, hidden: r.hidden, parent: null }))}
        />
      ))}
    </>
  );
}
