import type { Metadata } from "next";
import { TicketWizard } from "@/components/tickets/wizard/ticket-wizard";
import { requirePermission } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Créer un ticket" };

export default async function NewTicketPage({ searchParams }: { searchParams: Promise<{ type?: string }> }) {
  const [user, params] = await Promise.all([requirePermission("create_ticket"), searchParams]);
  const supabase = await createClient();

  const [types, crits, workshops, stations, machines, fields, last, refs] = await Promise.all([
    supabase.from("request_types").select("id, code, label, description, icon, color, is_suggestion").eq("hidden", false).order("position"),
    supabase.from("criticality_levels").select("id, code, label, description, emoji, color, target_minutes").eq("hidden", false).order("position"),
    supabase.from("workshops").select("id, name").eq("hidden", false).order("position"),
    supabase.from("workstations").select("id, name, workshop_id").eq("hidden", false).order("position"),
    supabase.from("machines").select("id, name, workstation_id, position").eq("hidden", false).order("position"),
    supabase.from("form_fields").select("*").eq("visible", true).order("step").order("position"),
    supabase
      .from("tickets")
      .select("workshop_id, workstation_id, machine_id, version_id, requesting_service_id")
      .eq("created_by", user.id)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabase.from("ref_items").select("id, list, label").in("list", ["version", "service"]).eq("hidden", false).order("position"),
  ]);
  const versions = (refs.data ?? []).filter((r) => r.list === "version").map(({ id, label }) => ({ id, label }));
  const services = (refs.data ?? []).filter((r) => r.list === "service").map(({ id, label }) => ({ id, label }));

  // Préremplissage : atelier du profil, puis poste/machine du dernier ticket s'ils sont dans le même atelier
  const workshopIds = new Set((workshops.data ?? []).map((w) => w.id));
  const workshopId = user.workshopId && workshopIds.has(user.workshopId) ? user.workshopId : (last.data?.workshop_id ?? null);
  const sameWorkshop = last.data && last.data.workshop_id === workshopId;
  const defaults = {
    workshop_id: workshopId && workshopIds.has(workshopId) ? workshopId : null,
    workstation_id: sameWorkshop && (stations.data ?? []).some((s) => s.id === last.data!.workstation_id) ? last.data!.workstation_id : null,
    machine_id: sameWorkshop && (machines.data ?? []).some((m) => m.id === last.data!.machine_id) ? last.data!.machine_id : null,
    version_id: sameWorkshop && versions.some((v) => v.id === last.data!.version_id) ? last.data!.version_id : null,
    // Service demandeur : le dernier utilisé, sinon « Production » pour un opérateur
    requesting_service_id:
      (last.data?.requesting_service_id && services.some((s) => s.id === last.data!.requesting_service_id) ? last.data.requesting_service_id : null) ??
      (user.role === "operateur" ? (services.find((s) => s.label.toLowerCase() === "production")?.id ?? null) : null),
  };

  // Machines regroupées par poste (dans l'ordre des postes), puis par position
  const stationOrder = new Map((stations.data ?? []).map((s, i) => [s.id, i]));
  const sortedMachines = [...(machines.data ?? [])]
    .sort((a, b) => (stationOrder.get(a.workstation_id ?? "") ?? -1) - (stationOrder.get(b.workstation_id ?? "") ?? -1) || a.position - b.position)
    .map(({ id, name, workstation_id }) => ({ id, name, workstation_id }));

  const preselected = params.type ? (types.data ?? []).find((t) => t.code === params.type)?.id : null;

  // Une liste vide (ex. aucun atelier paramétré) ne doit pas bloquer la création : le champ est retiré
  const emptyLists = new Set(
    [
      !(workshops.data ?? []).length && "workshop_id",
      !(stations.data ?? []).length && "workstation_id",
      !sortedMachines.length && "machine_id",
      !versions.length && "version_id",
      !services.length && "requesting_service_id",
    ].filter(Boolean) as string[],
  );
  const usableFields = (fields.data ?? []).filter((f) => !emptyLists.has(f.key));

  return (
    <TicketWizard
      userId={user.id}
      types={types.data ?? []}
      criticalities={crits.data ?? []}
      workshops={workshops.data ?? []}
      workstations={stations.data ?? []}
      machines={sortedMachines}
      versions={versions}
      services={services}
      fields={usableFields}
      defaults={defaults}
      preselectedTypeId={preselected}
    />
  );
}
