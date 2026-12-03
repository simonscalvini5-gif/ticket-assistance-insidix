import type { Metadata } from "next";
import Link from "next/link";
import { ListEditor } from "@/components/settings/list-editor";
import { TypesEditor } from "@/components/settings/types-editor";
import { requirePermission } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Listes de l'atelier" };

const TABS = [
  { key: "ateliers", label: "Ateliers / lignes" },
  { key: "postes", label: "Postes" },
  { key: "machines", label: "Machines" },
  { key: "types", label: "Types de demande" },
  { key: "causes", label: "Causes de résolution" },
] as const;

export default async function ListsPage({ searchParams }: { searchParams: Promise<{ liste?: string }> }) {
  await requirePermission("access_settings");
  const { liste } = await searchParams;
  const tab = TABS.find((t) => t.key === liste)?.key ?? "ateliers";
  const supabase = await createClient();
  const [workshops, stations, machines, types, causes] = await Promise.all([
    supabase.from("workshops").select("id, name, hidden, position").order("position"),
    supabase.from("workstations").select("id, name, hidden, position, workshop_id").order("position"),
    supabase.from("machines").select("id, name, hidden, position, workstation_id").order("position"),
    supabase.from("request_types").select("id, label, description, icon, color, is_suggestion, hidden, position").order("position"),
    supabase.from("resolution_causes").select("id, label, hidden, position").order("position"),
  ]);
  const wsName = new Map((workshops.data ?? []).map((w) => [w.id, w.name]));

  return (
    <>
      <div className="scroll-thin flex gap-2 overflow-x-auto pb-1" role="tablist">
        {TABS.map((t) => (
          <Link
            key={t.key}
            href={`?liste=${t.key}`}
            role="tab"
            aria-selected={tab === t.key}
            scroll={false}
            className={cn(
              "shrink-0 rounded-sm border px-3 py-1.5 text-[13px] font-medium transition-colors",
              tab === t.key ? "border-fg bg-fg text-bg" : "border-line bg-surface text-muted hover:border-line-strong hover:text-fg",
            )}
          >
            {t.label}
          </Link>
        ))}
      </div>

      {tab === "ateliers" && (
        <ListEditor
          table="workshops"
          title="Ateliers / lignes"
          description="Proposés à l'étape « Localisation ». Masquez un atelier qui n'existe plus : les anciens tickets le conservent."
          items={(workshops.data ?? []).map((w) => ({ id: w.id, name: w.name, hidden: w.hidden, parent: null }))}
        />
      )}
      {tab === "postes" && (
        <ListEditor
          table="workstations"
          title="Postes"
          description="Chaque poste est rattaché à un atelier (ou commun à tous)."
          parent={{ key: "workshop_id", label: "Atelier", options: (workshops.data ?? []).map((w) => ({ id: w.id, label: w.name })) }}
          items={(stations.data ?? []).map((s) => ({ id: s.id, name: s.name, hidden: s.hidden, parent: s.workshop_id }))}
        />
      )}
      {tab === "machines" && (
        <ListEditor
          table="machines"
          title="Machines"
          description="Chaque machine est rattachée à un poste (ou commune)."
          parent={{
            key: "workstation_id",
            label: "Poste",
            options: (stations.data ?? []).map((s) => ({ id: s.id, label: `${s.name}${s.workshop_id ? ` (${wsName.get(s.workshop_id) ?? ""})` : ""}` })),
          }}
          items={(machines.data ?? []).map((m) => ({ id: m.id, name: m.name, hidden: m.hidden, parent: m.workstation_id }))}
        />
      )}
      {tab === "types" && <TypesEditor items={types.data ?? []} />}
      {tab === "causes" && (
        <ListEditor
          table="resolution_causes"
          field="label"
          title="Causes de résolution"
          description="Proposées au Bureau Méthode quand un ticket est marqué résolu."
          items={(causes.data ?? []).map((c) => ({ id: c.id, name: c.label, hidden: c.hidden, parent: null }))}
        />
      )}
    </>
  );
}
