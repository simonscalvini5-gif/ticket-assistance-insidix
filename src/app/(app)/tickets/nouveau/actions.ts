"use server";

import { revalidatePath } from "next/cache";
import { ActionError, assertPermission, runAction } from "@/lib/auth";
import { notifyTicketCreated } from "@/lib/email/notify";
import { createClient } from "@/lib/supabase/server";
import type { Database, Json } from "@/lib/supabase/database.types";
import { fieldOptions, isFieldApplicable, validateDraft, type FormField, type TicketDraft } from "@/lib/tickets/form";
import { isUuid } from "@/lib/utils";

type TicketInsert = Database["public"]["Tables"]["tickets"]["Insert"];
const FREQUENCIES = ["premiere_fois", "occasionnel", "recurrent", "permanent"] as const;
const GAINS = ["temps", "qualite", "securite", "cout"];

function text(v: unknown, max = 5000) {
  if (typeof v !== "string") return null;
  const t = v.trim();
  return t ? t.slice(0, max) : null;
}

function int(v: unknown) {
  if (typeof v !== "number" || !Number.isFinite(v) || v < 0) return null;
  return Math.min(Math.round(v), 10_000_000);
}

function isoDate(v: unknown) {
  if (typeof v !== "string" || !v) return null;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

/** Nettoie les valeurs des champs personnalisés selon leur type. */
function sanitizeCustom(fields: FormField[], values: TicketDraft["custom_fields"]): Record<string, Json> {
  const out: Record<string, Json> = {};
  for (const f of fields) {
    const v = values?.[f.key];
    if (v == null || v === "") continue;
    switch (f.type) {
      case "text":
        if (text(v, 500)) out[f.key] = text(v, 500);
        break;
      case "textarea":
        if (text(v)) out[f.key] = text(v);
        break;
      case "number":
        if (typeof v === "number" && Number.isFinite(v)) out[f.key] = v;
        break;
      case "date":
        if (isoDate(v)) out[f.key] = isoDate(v);
        break;
      case "boolean":
        if (typeof v === "boolean") out[f.key] = v;
        break;
      case "list":
        if (fieldOptions(f).some((o) => o.value === v)) out[f.key] = String(v);
        break;
    }
  }
  return out;
}

export async function createTicket(draft: TicketDraft) {
  return runAction(async () => {
    await assertPermission("create_ticket");
    const supabase = await createClient();

    if (!isUuid(draft.request_type_id)) throw new ActionError("Choisissez un type de demande.");
    if (!isUuid(draft.criticality_id)) throw new ActionError("Choisissez une criticité.");

    const [{ data: fields }, { data: type }, { data: crit }] = await Promise.all([
      supabase.from("form_fields").select("*").order("position"),
      supabase.from("request_types").select("id, is_suggestion, hidden").eq("id", draft.request_type_id).maybeSingle(),
      supabase.from("criticality_levels").select("id, hidden").eq("id", draft.criticality_id).maybeSingle(),
    ]);
    if (!type || type.hidden) throw new ActionError("Ce type de demande n'est plus disponible.");
    if (!crit || crit.hidden) throw new ActionError("Cette criticité n'est plus disponible.");

    const isSuggestion = type.is_suggestion;
    // Champs de liste dont la liste est vide : non exigés (cohérent avec l'assistant)
    const [{ count: nWorkshops }, { count: nStations }, { count: nMachines }, { count: nVersions }, { count: nServices }] = await Promise.all([
      supabase.from("workshops").select("id", { count: "exact", head: true }).eq("hidden", false),
      supabase.from("workstations").select("id", { count: "exact", head: true }).eq("hidden", false),
      supabase.from("machines").select("id", { count: "exact", head: true }).eq("hidden", false),
      supabase.from("ref_items").select("id", { count: "exact", head: true }).eq("list", "version").eq("hidden", false),
      supabase.from("ref_items").select("id", { count: "exact", head: true }).eq("list", "service").eq("hidden", false),
    ]);
    const empty: Record<string, boolean> = {
      workshop_id: !nWorkshops,
      workstation_id: !nStations,
      machine_id: !nMachines,
      version_id: !nVersions,
      requesting_service_id: !nServices,
    };
    const allFields = (fields ?? []).filter((f) => !empty[f.key]);
    const errors = validateDraft(allFields, draft, isSuggestion);
    const firstError = Object.values(errors)[0];
    if (firstError) throw new ActionError(firstError);

    const applicable = new Set(allFields.filter((f) => isFieldApplicable(f, isSuggestion)).map((f) => f.key));
    const has = (key: string) => applicable.has(key);

    const insert: TicketInsert = {
      created_by: (await supabase.auth.getUser()).data.user!.id,
      request_type_id: type.id,
      criticality_id: crit.id,
      workshop_id: has("workshop_id") && isUuid(draft.workshop_id) ? draft.workshop_id : null,
      workstation_id: has("workstation_id") && isUuid(draft.workstation_id) ? draft.workstation_id : null,
      machine_id: has("machine_id") && isUuid(draft.machine_id) ? draft.machine_id : null,
      version_id: has("version_id") && isUuid(draft.version_id) ? draft.version_id : null,
      requesting_service_id: has("requesting_service_id") && isUuid(draft.requesting_service_id) ? draft.requesting_service_id : null,
      part_reference: has("part_reference") ? text(draft.part_reference, 120) : null,
      title: (text(draft.title, 120) ?? "").slice(0, 120),
      description: has("description") ? text(draft.description) : null,
      started_at: has("started_at") ? isoDate(draft.started_at) : null,
      frequency: has("frequency") && FREQUENCIES.includes(draft.frequency as (typeof FREQUENCIES)[number]) ? (draft.frequency as (typeof FREQUENCIES)[number]) : null,
      attempted_actions: has("attempted_actions") ? text(draft.attempted_actions) : null,
      suggestion_current: has("suggestion_current") ? text(draft.suggestion_current) : null,
      suggestion_proposal: has("suggestion_proposal") ? text(draft.suggestion_proposal) : null,
      suggestion_gains: has("suggestion_gains") ? (draft.suggestion_gains ?? []).filter((g) => GAINS.includes(g)) : [],
      suggestion_gain_details: has("suggestion_gains") ? text(draft.suggestion_gain_details, 1000) : null,
      production_stopped: has("production_stopped") ? draft.production_stopped === true : false,
      downtime_minutes: has("downtime_minutes") ? int(draft.downtime_minutes) : null,
      parts_impacted: has("parts_impacted") ? int(draft.parts_impacted) : null,
      parts_scrapped: has("parts_scrapped") ? int(draft.parts_scrapped) : null,
      people_impacted: has("people_impacted") ? int(draft.people_impacted) : null,
      custom_fields: sanitizeCustom(
        allFields.filter((f) => !f.is_system && f.type !== "photo" && isFieldApplicable(f, isSuggestion)),
        draft.custom_fields,
      ),
    };
    if (insert.title.length < 3) throw new ActionError("Le titre doit faire au moins 3 caractères.");

    const { data, error } = await supabase.from("tickets").insert(insert).select("id, number").single();
    if (error || !data) {
      console.error("[createTicket]", error);
      throw new ActionError("Le ticket n'a pas pu être enregistré. Vérifiez votre connexion et réessayez.");
    }
    return data;
  });
}

/** Après l'envoi des photos : e-mail aux destinataires automatiques. */
export async function finalizeTicketCreation(ticketId: string) {
  return runAction(async () => {
    await assertPermission();
    if (!isUuid(ticketId)) throw new ActionError("Ticket invalide.");
    const supabase = await createClient();
    const { data: ticket } = await supabase.from("tickets").select("id, created_at").eq("id", ticketId).maybeSingle();
    if (!ticket) throw new ActionError("Ticket introuvable.");
    // Notification uniquement juste après la création (évite les renvois répétés)
    if (Date.now() - new Date(ticket.created_at).getTime() > 30 * 60_000) return { emailed: false };
    const result = await notifyTicketCreated(ticketId);
    revalidatePath("/accueil");
    revalidatePath("/methode");
    return { emailed: result.ok };
  });
}
