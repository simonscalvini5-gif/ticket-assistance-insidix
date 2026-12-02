"use server";

import { createHash, randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { ActionError, assertPermission, can, runAction } from "@/lib/auth";
import { publicEnv } from "@/lib/env";
import { notifyCommentAdded, notifyStatusChanged, sendForwardEmail, sendInfoRequestEmail } from "@/lib/email/notify";
import { getGeneralSettings } from "@/lib/settings";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/lib/supabase/database.types";
import { getTicketById } from "@/lib/tickets/queries";
import { STATUS_META, TRANSITIONS, type TicketStatus } from "@/lib/tickets/status";
import { friendlyError, isUuid } from "@/lib/utils";

type TicketUpdate = Database["public"]["Tables"]["tickets"]["Update"];

function revalidateTicket(number: string) {
  revalidatePath(`/tickets/${number}`);
  revalidatePath("/methode");
  revalidatePath("/accueil");
}

async function loadTicket(ticketId: string) {
  if (!isUuid(ticketId)) throw new ActionError("Ticket invalide.");
  const supabase = await createClient();
  const { data } = await getTicketById(supabase, ticketId);
  if (!data) throw new ActionError("Ticket introuvable ou inaccessible.");
  return { supabase, ticket: data };
}

// ---------------------------------------------------------------------------
// Statut
// ---------------------------------------------------------------------------
const resolveSchema = z.object({
  cause_id: z.string().uuid("Choisissez la cause identifiée."),
  action: z.string().trim().min(3, "Décrivez l'action réalisée.").max(5000),
  time_spent_minutes: z.coerce.number().int().min(0, "Temps passé invalide.").max(100_000),
  resolved_at: z.string().optional(),
});

export async function changeStatus(
  ticketId: string,
  to: TicketStatus,
  payload?: { cause_id?: string; action?: string; time_spent_minutes?: number | string; resolved_at?: string; reason?: string },
) {
  return runAction(async () => {
    const needed = to === "cloture" || to === "rejete" ? "close_ticket" : "edit_ticket";
    const user = await assertPermission(needed);
    const { supabase, ticket } = await loadTicket(ticketId);
    if (!TRANSITIONS[ticket.status].includes(to)) {
      throw new ActionError(`Passage impossible de « ${STATUS_META[ticket.status].label} » à « ${STATUS_META[to].label} ».`);
    }

    const update: TicketUpdate = { status: to };
    if (to === "pris_en_charge" && !ticket.assigned_to && can(user, "assign_ticket")) update.assigned_to = user.id;
    if (to === "resolu") {
      const parsed = resolveSchema.safeParse(payload ?? {});
      if (!parsed.success) throw new ActionError(parsed.error.issues[0].message);
      update.resolution_cause_id = parsed.data.cause_id;
      update.resolution_action = parsed.data.action;
      update.time_spent_minutes = parsed.data.time_spent_minutes;
      if (parsed.data.resolved_at) {
        const d = new Date(parsed.data.resolved_at);
        if (Number.isNaN(d.getTime()) || d.getTime() > Date.now() + 60_000) throw new ActionError("La date de résolution ne peut pas être dans le futur.");
        if (d.getTime() < new Date(ticket.created_at).getTime()) throw new ActionError("La date de résolution est antérieure à la création du ticket.");
        update.resolved_at = d.toISOString();
      }
      if (!ticket.assigned_to && can(user, "assign_ticket")) update.assigned_to = user.id;
    }
    if (to === "rejete") {
      const reason = (payload?.reason ?? "").trim();
      if (reason.length < 3) throw new ActionError("Indiquez le motif du rejet.");
      update.rejection_reason = reason.slice(0, 2000);
    }

    const { error } = await supabase.from("tickets").update(update).eq("id", ticket.id);
    if (error) throw new ActionError(friendlyError(error));

    await notifyStatusChanged(ticket.id, ticket.status, user.id, user.fullName);
    revalidateTicket(ticket.number);
    return { status: to };
  }, `Statut mis à jour : ${STATUS_META[to].label}`);
}

export async function assignTicket(ticketId: string, assigneeId: string | null) {
  return runAction(async () => {
    await assertPermission("assign_ticket");
    const { supabase, ticket } = await loadTicket(ticketId);
    if (assigneeId && !isUuid(assigneeId)) throw new ActionError("Personne invalide.");
    const { error } = await supabase.from("tickets").update({ assigned_to: assigneeId }).eq("id", ticket.id);
    if (error) throw new ActionError(friendlyError(error));
    revalidateTicket(ticket.number);
  }, assigneeId ? "Ticket assigné" : "Assignation retirée");
}

// ---------------------------------------------------------------------------
// Modification du contenu (Bureau Méthode)
// ---------------------------------------------------------------------------
const editSchema = z.object({
  title: z.string().trim().min(3, "Le titre doit faire au moins 3 caractères.").max(120),
  request_type_id: z.string().uuid(),
  criticality_id: z.string().uuid(),
  workshop_id: z.string().uuid().nullable(),
  workstation_id: z.string().uuid().nullable(),
  machine_id: z.string().uuid().nullable(),
  part_reference: z.string().trim().max(120).nullable(),
  description: z.string().trim().max(5000).nullable(),
  production_stopped: z.boolean(),
  downtime_minutes: z.number().int().min(0).nullable(),
  parts_impacted: z.number().int().min(0).nullable(),
  parts_scrapped: z.number().int().min(0).nullable(),
  people_impacted: z.number().int().min(0).nullable(),
});

export async function updateTicketContent(ticketId: string, values: z.input<typeof editSchema>) {
  return runAction(async () => {
    await assertPermission("edit_ticket");
    const parsed = editSchema.safeParse(values);
    if (!parsed.success) throw new ActionError(parsed.error.issues[0].message);
    const { supabase, ticket } = await loadTicket(ticketId);
    const v = parsed.data;
    const { error } = await supabase
      .from("tickets")
      .update({ ...v, part_reference: v.part_reference || null, description: v.description || null })
      .eq("id", ticket.id);
    if (error) throw new ActionError(friendlyError(error));
    revalidateTicket(ticket.number);
  }, "Ticket modifié");
}

// ---------------------------------------------------------------------------
// Commentaires
// ---------------------------------------------------------------------------
export async function addComment(ticketId: string, body: string) {
  return runAction(async () => {
    const user = await assertPermission();
    const text = (body ?? "").trim();
    if (!text) throw new ActionError("Le commentaire est vide.");
    if (text.length > 5000) throw new ActionError("Commentaire trop long (5 000 caractères maximum).");
    const { supabase, ticket } = await loadTicket(ticketId);
    const { error } = await supabase.from("ticket_comments").insert({ ticket_id: ticket.id, body: text });
    if (error) throw new ActionError(friendlyError(error));
    await notifyCommentAdded(ticket.id, text, user.id, user.fullName);
    revalidateTicket(ticket.number);
  }, "Commentaire ajouté");
}

// ---------------------------------------------------------------------------
// Demander des infos (lien sécurisé, sans compte)
// ---------------------------------------------------------------------------
const recipientSchema = z.object({
  email: z.string().trim().toLowerCase().email("Adresse e-mail invalide."),
  name: z.string().trim().max(120).optional().default(""),
  message: z.string().trim().min(5, "Écrivez un message.").max(5000),
  saveContact: z.boolean().optional().default(false),
});

export async function requestInfo(ticketId: string, input: z.input<typeof recipientSchema>) {
  return runAction(async () => {
    const user = await assertPermission("edit_ticket");
    const parsed = recipientSchema.safeParse(input);
    if (!parsed.success) throw new ActionError(parsed.error.issues[0].message);
    const { email, name, message, saveContact } = parsed.data;
    const { supabase, ticket } = await loadTicket(ticketId);
    const settings = await getGeneralSettings();

    const token = randomBytes(32).toString("base64url");
    const tokenHash = createHash("sha256").update(token).digest("hex");
    const expiresAt = new Date(Date.now() + Math.max(1, settings.info_request_expiry_days) * 24 * 3600_000);

    const { error } = await supabase.from("info_requests").insert({
      ticket_id: ticket.id,
      token_hash: tokenHash,
      recipient_email: email,
      recipient_name: name || null,
      message,
      max_uses: Math.min(20, Math.max(1, settings.info_request_max_uses)),
      expires_at: expiresAt.toISOString(),
    });
    if (error) throw new ActionError(friendlyError(error));

    const sent = await sendInfoRequestEmail({
      ticket,
      to: email,
      message,
      responseUrl: `${publicEnv.appUrl}/reponse/${token}`,
      expiresAt,
      senderName: user.fullName,
      senderEmail: user.email,
    });
    if (!sent.ok) throw new ActionError(`La demande est enregistrée mais l'e-mail n'a pas pu partir : ${sent.error}`);

    await supabase.from("ticket_events").insert({ ticket_id: ticket.id, type: "info_requested", data: { email, name: name || null } });
    if (["nouveau", "pris_en_charge", "en_cours"].includes(ticket.status)) {
      await supabase.from("tickets").update({ status: "en_attente_infos", assigned_to: ticket.assigned_to ?? user.id }).eq("id", ticket.id);
      await notifyStatusChanged(ticket.id, ticket.status, user.id, user.fullName);
    }
    if (saveContact) {
      const { data: exists } = await supabase.from("contacts").select("id").eq("email", email).maybeSingle();
      if (!exists) await supabase.from("contacts").insert({ email, name: name || email, category: "autre" });
    }
    revalidateTicket(ticket.number);
  }, "Demande envoyée. Le ticket passe « En attente d'infos ».");
}

export async function revokeInfoRequest(requestId: string) {
  return runAction(async () => {
    await assertPermission("edit_ticket");
    if (!isUuid(requestId)) throw new ActionError("Demande invalide.");
    const supabase = await createClient();
    const { data, error } = await supabase.from("info_requests").update({ revoked: true }).eq("id", requestId).select("ticket_id").maybeSingle();
    if (error || !data) throw new ActionError(friendlyError(error));
    const { data: t } = await supabase.from("tickets").select("number").eq("id", data.ticket_id).single();
    if (t) revalidateTicket(t.number);
  }, "Lien désactivé");
}

// ---------------------------------------------------------------------------
// Transférer le ticket
// ---------------------------------------------------------------------------
export async function forwardTicket(ticketId: string, input: { email: string; message: string; name?: string }) {
  return runAction(async () => {
    const user = await assertPermission("edit_ticket");
    const parsed = z
      .object({ email: z.string().trim().toLowerCase().email("Adresse e-mail invalide."), message: z.string().trim().max(5000), name: z.string().optional() })
      .safeParse(input);
    if (!parsed.success) throw new ActionError(parsed.error.issues[0].message);
    const { supabase, ticket } = await loadTicket(ticketId);
    // Chargement complet (avec pièces jointes) côté serveur
    const admin = createAdminClient();
    const { data: full } = await getTicketById(admin, ticket.id);
    const sent = await sendForwardEmail({
      ticket: full ?? ticket,
      to: parsed.data.email,
      message: parsed.data.message || "(sans message)",
      senderName: user.fullName,
      senderEmail: user.email,
    });
    if (!sent.ok) throw new ActionError(`L'e-mail n'a pas pu partir : ${sent.error}`);
    await supabase.from("ticket_events").insert({
      ticket_id: ticket.id,
      type: "forwarded",
      data: { email: parsed.data.email, name: parsed.data.name ?? null, message: parsed.data.message.slice(0, 500) },
    });
    revalidateTicket(ticket.number);
  }, "Ticket transféré");
}

// ---------------------------------------------------------------------------
// Pièces jointes et suppression
// ---------------------------------------------------------------------------
export async function deleteAttachment(attachmentId: string) {
  return runAction(async () => {
    await assertPermission();
    if (!isUuid(attachmentId)) throw new ActionError("Fichier invalide.");
    const supabase = await createClient();
    const { data: att } = await supabase.from("ticket_attachments").select("id, storage_path, ticket_id").eq("id", attachmentId).maybeSingle();
    if (!att) throw new ActionError("Fichier introuvable.");
    const { data: deleted, error } = await supabase.from("ticket_attachments").delete().eq("id", att.id).select("id");
    if (error || !deleted?.length) throw new ActionError("Vous ne pouvez pas supprimer ce fichier.");
    await supabase.storage.from("ticket-attachments").remove([att.storage_path]);
    const { data: t } = await supabase.from("tickets").select("number").eq("id", att.ticket_id).single();
    if (t) revalidateTicket(t.number);
  }, "Fichier supprimé");
}

export async function attachmentsAdded(ticketId: string) {
  return runAction(async () => {
    const { ticket } = await loadTicket(ticketId);
    revalidateTicket(ticket.number);
  });
}

export async function deleteTicket(ticketId: string) {
  const res = await runAction(async () => {
    const user = await assertPermission("delete_ticket");
    const { supabase, ticket } = await loadTicket(ticketId);
    const admin = createAdminClient();
    const { data: files } = await admin.from("ticket_attachments").select("storage_path").eq("ticket_id", ticket.id);
    const { error } = await supabase.from("tickets").delete().eq("id", ticket.id);
    if (error) throw new ActionError(friendlyError(error));
    if (files?.length) await admin.storage.from("ticket-attachments").remove(files.map((f) => f.storage_path));
    await admin.from("audit_log").insert({
      actor_id: user.id,
      actor_name: user.fullName,
      action: "suppression",
      entity: "tickets",
      entity_id: ticket.id,
      details: { libelle: `${ticket.number} – ${ticket.title}` },
    });
    revalidatePath("/methode");
  });
  if (res.ok) redirect("/methode");
  return res;
}
