import type { Metadata } from "next";
import { MachinesEditor } from "@/components/decoupe/methode/catalog-editor";
import { SettingsBlock } from "@/components/decoupe/methode/settings-block";
import { loadCutData } from "@/lib/decoupe/load";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Découpe : machines" };

/** Machines de la découpe : liste des pièces (goulottes et profilés) à couper pour une machine complète. */
export default async function DecoupeMachinesSettingsPage() {
  const data = await loadCutData(await createClient(), { all: true });
  return (
    <SettingsBlock
      id="machines"
      title="Machines à découper"
      description="Pièces à couper pour une machine complète. Les goulottes apparaissent dans l'atelier Goulottes, les profilés dans l'atelier Profilés."
    >
      <MachinesEditor machines={data.machines} sections={data.sections.map((s) => ({ id: s.id, name: s.name, family: s.family, active: s.active }))} />
    </SettingsBlock>
  );
}
