"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { ActionError, assertPermission, can, runAction } from "@/lib/auth";
import { applyIndicatorsImport, parseIndicatorsWorkbook } from "@/lib/indicators/excel";
import { createClient } from "@/lib/supabase/server";
import { friendlyError, isUuid } from "@/lib/utils";

const PATHS = ["/methode/indicateurs", "/methode/dashboard"];
const refresh = () => PATHS.forEach((p) => revalidatePath(p));

const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date invalide.");
const optDate = z.union([date, z.literal(""), z.null()]).transform((v) => v || null);
const uuid = z.string().uuid();
const optUuid = z.union([uuid, z.literal(""), z.null()]).transform((v) => v || null);
const optText = (max: number) => z.union([z.string().trim().max(max), z.null()]).transform((v) => (v ? v : null));

const schemas = {
  method_documents: z.object({
      machine_id: uuid,
      version_id: optUuid,
      reference: optText(60),
      designation: optText(200),
      planned_date: date,
      available_date: optDate,
      comment: optText(1000),
    }),
  quality_controls: z.object({
    machine_id: uuid,
    version_id: optUuid,
    control_date: optDate,
    controlled: z.number().int().min(1, "Saisissez le nombre de dossiers contrôlés."),
    anomalies: z.record(z.string(), z.number().int().min(0)),
    comment: optText(1000),
  }),
  method_requests: z
    .object({
      number: optText(40),
      requested_on: date,
      service_id: optUuid,
      subject: optText(300),
      closed_on: optDate,
      comment: optText(1000),
    })
    .refine((v) => !v.closed_on || v.closed_on >= v.requested_on, { message: "La clôture ne peut pas précéder la demande." }),
  nonconformities: z
    .object({
      number: optText(40),
      machine_id: uuid,
      version_id: optUuid,
      cause_id: optUuid,
      origin_id: optUuid,
      description: optText(2000),
      created_on: date,
      closed_on: optDate,
      action: optText(2000),
      ticket_id: optUuid,
    })
    .refine((v) => !v.closed_on || v.closed_on >= v.created_on, { message: "La clôture ne peut pas précéder la création." }),
} as const;

export type RegisterTable = keyof typeof schemas;

const LABELS: Record<RegisterTable, [string, string]> = {
  method_documents: ["Document ajouté", "Document modifié"],
  quality_controls: ["Contrôle ajouté", "Contrôle modifié"],
  method_requests: ["Demande ajoutée", "Demande modifiée"],
  nonconformities: ["Non-conformité créée", "Non-conformité modifiée"],
};

export async function saveRegisterRow(table: RegisterTable, id: string | null, values: Record<string, unknown>) {
  return runAction(async () => {
    await assertPermission("manage_indicators");
    const schema = schemas[table];
    if (!schema) throw new ActionError("Registre inconnu.");
    const parsed = schema.safeParse(values);
    if (!parsed.success) throw new ActionError(parsed.error.issues[0].message);
    const data = { ...(parsed.data as Record<string, unknown>) };
    if (table === "quality_controls") {
      const total = Object.values(data.anomalies as Record<string, number>).reduce((s, n) => s + n, 0);
      if (total > (data.controlled as number)) throw new ActionError("Plus de dossiers en anomalie que de dossiers contrôlés.");
    }
    if (table === "nonconformities" && data.number == null) data.number = "";
    const supabase = await createClient();
    const { error } = id
      ? await supabase.from(table).update(data as never).eq("id", id)
      : await supabase.from(table).insert(data as never);
    if (error) throw new ActionError(friendlyError(error));
    refresh();
  }, LABELS[table][id ? 1 : 0]);
}

export async function deleteRegisterRow(table: RegisterTable, id: string) {
  return runAction(async () => {
    await assertPermission("manage_indicators");
    if (!isUuid(id) || !(table in schemas)) throw new ActionError("Ligne invalide.");
    const supabase = await createClient();
    const { error, count } = await supabase.from(table).delete({ count: "exact" }).eq("id", id);
    if (error) throw new ActionError(friendlyError(error));
    if (!count) throw new ActionError("Suppression refusée.");
    refresh();
  }, "Ligne supprimée");
}

/** Aperçu d'un classeur avant import (aucune écriture). */
export async function previewWorkbook(formData: FormData) {
  return runAction(async () => {
    await assertPermission("manage_indicators");
    const file = formData.get("file");
    if (!(file instanceof File) || file.size === 0) throw new ActionError("Choisissez un fichier Excel (.xlsx).");
    if (file.size > 10 * 1024 * 1024) throw new ActionError("Fichier trop volumineux (10 Mo maximum).");
    if (!/\.xlsx$/i.test(file.name)) throw new ActionError("Seuls les fichiers .xlsx sont acceptés.");
    try {
      const parsed = await parseIndicatorsWorkbook(await file.arrayBuffer());
      return {
        documents: parsed.documents.length,
        controls: parsed.controls.length,
        requests: parsed.requests.length,
        ncs: parsed.ncs.length,
        machines: parsed.lists.machines,
        versions: parsed.lists.versions,
        hasSettings: Object.keys(parsed.settings.items).length > 0,
        year: parsed.settings.year,
        warnings: parsed.warnings.slice(0, 30),
      };
    } catch (e) {
      console.error("[aperçu import]", e);
      throw new ActionError("Le fichier n'a pas pu être lu : vérifiez qu'il s'agit bien du classeur « Indicateurs Méthodes ».");
    }
  });
}

/** Import du classeur (remplacement ou ajout), avec la session de l'utilisateur (RLS). */
export async function importWorkbook(formData: FormData) {
  return runAction(async () => {
    const user = await assertPermission("manage_indicators");
    const file = formData.get("file");
    if (!(file instanceof File) || file.size === 0) throw new ActionError("Choisissez un fichier Excel (.xlsx).");
    const replace = formData.get("mode") !== "ajouter";
    const importSettings = formData.get("settings") === "1" && can(user, "access_settings");
    const parsed = await parseIndicatorsWorkbook(await file.arrayBuffer());
    // Les listes (machines, versions, causes…) ne peuvent être complétées que par une personne ayant le droit « Paramètres »
    if (!can(user, "access_settings")) {
      const supabase = await createClient();
      const [{ data: machines }, { data: refs }] = await Promise.all([supabase.from("machines").select("name"), supabase.from("ref_items").select("label")]);
      const known = new Set([...(machines ?? []).map((m) => m.name.toLowerCase()), ...(refs ?? []).map((r) => r.label.toLowerCase())]);
      const unknown = [...parsed.documents.map((d) => d.machine), ...parsed.controls.map((c) => c.machine), ...parsed.ncs.map((n) => n.machine)].filter((m) => !known.has(m.toLowerCase()));
      if (unknown.length) throw new ActionError(`Machines inconnues (${[...new Set(unknown)].join(", ")}) : demandez à une personne ayant le droit « Paramètres » d'importer ce fichier.`);
      parsed.lists = { machines: [], versions: [], anomaly_causes: [], nc_causes: [], nc_origins: [], services: [] };
    }
    try {
      const supabase = await createClient();
      const report = await applyIndicatorsImport(supabase, parsed, { replace, importSettings });
      refresh();
      revalidatePath("/methode/parametres/indicateurs");
      return report;
    } catch (e) {
      console.error("[import]", e);
      throw new ActionError(`Import interrompu : ${e instanceof Error ? e.message : "erreur inconnue"}`);
    }
  });
}
