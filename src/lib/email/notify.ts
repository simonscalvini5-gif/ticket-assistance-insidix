import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { publicEnv, serverEnv } from "@/lib/env";
import { formatDateTime, formatDuration } from "@/lib/format";
import { getAppearance } from "@/lib/settings";
import { STATUS_META, type TicketStatus } from "@/lib/tickets/status";
import {
  getTicketById,
  ticketDescriptionText,
  ticketLocation,
  ticketSummaryText,
  type TicketFull,
} from "@/lib/tickets/queries";
import { emailLayout, type EmailBranding } from "./layout";
import { renderTemplate, type TemplateVars } from "./render";
import { sendEmail, type MailAttachment, type SendResult } from "./send";

export type TemplateKey =
  | "ticket_created"
  | "status_changed"
  | "comment_added"
  | "info_request"
  | "info_received"
  | "forward"
  | "invitation"
  | "password_reset";

/** Modèles indispensables : jamais désactivables. */
export const ALWAYS_ON_TEMPLATES: TemplateKey[] = ["invitation", "password_reset", "info_request", "forward"];

const MAX_ATTACHMENT_BYTES = 9 * 1024 * 1024;

async function branding(): Promise<EmailBranding> {
  const a = await getAppearance();
  const logo = a.logo_url && /^https?:\/\//.test(a.logo_url) ? a.logo_url : `${publicEnv.appUrl}/logo-tdm.png`;
  return { siteName: a.site_name, logoUrl: logo, primaryColor: a.primary_color, appUrl: publicEnv.appUrl };
}

async function loadTemplate(key: TemplateKey) {
  const admin = createAdminClient();
  const { data } = await admin.from("email_templates").select("subject, body, enabled").eq("key", key).maybeSingle();
  if (!data) return null;
  if (!data.enabled && !ALWAYS_ON_TEMPLATES.includes(key)) return null;
  return data;
}

export function ticketUrl(number: string) {
  return `${publicEnv.appUrl}/tickets/${encodeURIComponent(number)}`;
}

function ticketVars(t: TicketFull, site: string): TemplateVars {
  return {
    numero: t.number,
    titre: t.title,
    type: t.request_type?.label ?? "",
    criticite: t.criticality?.label ?? "",
    CRITICITE: (t.criticality?.label ?? "").split("/")[0].trim().toUpperCase(),
    delai_cible: formatDuration(t.target_minutes),
    localisation: ticketLocation(t),
    production_arretee: t.production_stopped ? "OUI" : "non",
    description: ticketDescriptionText(t),
    resume: ticketSummaryText(t),
    createur: t.created_by_name ?? "",
    statut: STATUS_META[t.status].label,
    lien: ticketUrl(t.number),
    site,
  };
}

function ticketDetails(t: TicketFull) {
  return [
    { label: "Numéro", value: t.number },
    { label: "Type", value: t.request_type?.label ?? "—" },
    { label: "Criticité", value: `${t.criticality?.emoji ?? ""} ${t.criticality?.label ?? ""}`.trim() },
    { label: "Localisation", value: ticketLocation(t) },
    { label: "Créé par", value: t.created_by_name ?? "—" },
  ];
}

/** Photos du ticket en pièces jointes (dans la limite d'environ 9 Mo). */
async function ticketAttachments(ticketId: string): Promise<{ files: MailAttachment[]; skipped: number }> {
  const admin = createAdminClient();
  const { data: rows } = await admin
    .from("ticket_attachments")
    .select("storage_path, file_name, mime_type, size_bytes")
    .eq("ticket_id", ticketId)
    .order("created_at");
  const files: MailAttachment[] = [];
  let total = 0;
  let skipped = 0;
  for (const row of rows ?? []) {
    const size = row.size_bytes ?? 0;
    if (total + size > MAX_ATTACHMENT_BYTES) {
      skipped++;
      continue;
    }
    const { data: blob } = await admin.storage.from("ticket-attachments").download(row.storage_path);
    if (!blob) continue;
    const buf = Buffer.from(await blob.arrayBuffer());
    total += buf.length;
    files.push({ filename: row.file_name, content: buf, contentType: row.mime_type ?? undefined });
  }
  return { files, skipped };
}

async function compose(
  key: TemplateKey,
  vars: TemplateVars,
  opts: {
    to: string | string[];
    accent?: string;
    badge?: { label: string; color: string } | null;
    cta?: { url: string; label: string } | null;
    details?: { label: string; value: string }[];
    attachments?: MailAttachment[];
    replyTo?: string;
    footerNote?: string;
  },
): Promise<SendResult> {
  const tpl = await loadTemplate(key);
  if (!tpl) return { ok: true, provider: "désactivé" };
  const b = await branding();
  const allVars = { site: b.siteName, ...vars };
  const subject = renderTemplate(tpl.subject, allVars).replace(/\s+/g, " ").trim();
  const text = renderTemplate(tpl.body, allVars);
  const html = emailLayout({
    branding: b,
    bodyText: text,
    preheader: subject,
    accent: opts.accent,
    badge: opts.badge,
    cta: opts.cta,
    details: opts.details,
    footerNote: opts.footerNote,
  });
  return sendEmail({ to: opts.to, subject, html, text, attachments: opts.attachments, replyTo: opts.replyTo });
}

// ---------------------------------------------------------------------------
// Création de ticket → destinataires automatiques
// ---------------------------------------------------------------------------
export async function notifyTicketCreated(ticketId: string): Promise<SendResult> {
  const admin = createAdminClient();
  const { data: t } = await getTicketById(admin, ticketId);
  if (!t) return { ok: false, error: "Ticket introuvable" };

  const { data: rows } = await admin
    .from("notification_recipients")
    .select("email, criticality_id, request_type_id")
    .eq("active", true);
  let recipients = (rows ?? [])
    .filter((r) => (!r.criticality_id || r.criticality_id === t.criticality_id) && (!r.request_type_id || r.request_type_id === t.request_type_id))
    .map((r) => r.email.toLowerCase());
  if ((rows ?? []).length === 0) recipients = serverEnv().defaultRecipients;
  recipients = [...new Set(recipients)];
  if (recipients.length === 0) return { ok: true, provider: "aucun destinataire" };

  const b = await branding();
  const { files, skipped } = await ticketAttachments(t.id);
  const vars = ticketVars(t, b.siteName);
  if (skipped) vars.description += `\n\n(${skipped} fichier(s) volumineux non joint(s) : voir le ticket)`;

  return compose("ticket_created", vars, {
    to: recipients,
    accent: t.criticality?.color,
    badge: t.criticality ? { label: t.criticality.label, color: t.criticality.color } : null,
    cta: { url: ticketUrl(t.number), label: "Ouvrir le ticket" },
    details: ticketDetails(t),
    attachments: files,
  });
}

// ---------------------------------------------------------------------------
// Changement de statut → créateur
// ---------------------------------------------------------------------------
export async function notifyStatusChanged(ticketId: string, from: TicketStatus, actorId: string, actorName: string) {
  const admin = createAdminClient();
  const { data: t } = await getTicketById(admin, ticketId);
  if (!t || !t.creator || !t.creator.active || t.created_by === actorId) return { ok: true, provider: "inutile" } as SendResult;

  const details: string[] = [];
  if (t.status === "resolu") {
    if (t.cause?.label) details.push(`Cause identifiée : ${t.cause.label}`);
    if (t.resolution_action) details.push(`Action réalisée : ${t.resolution_action}`);
  }
  if (t.status === "rejete" && t.rejection_reason) details.push(`Motif : ${t.rejection_reason}`);
  if (t.assignee && t.status === "pris_en_charge") details.push(`Pris en charge par ${t.assignee.first_name} ${t.assignee.last_name}`.trim());

  const b = await branding();
  return compose(
    "status_changed",
    {
      ...ticketVars(t, b.siteName),
      ancien_statut: STATUS_META[from].label,
      details: details.length ? `\n${details.join("\n")}` : "",
      destinataire: t.creator.first_name || t.creator.email,
      auteur: actorName,
    },
    {
      to: t.creator.email,
      accent: STATUS_META[t.status].color,
      badge: { label: STATUS_META[t.status].label, color: STATUS_META[t.status].color },
      cta: { url: ticketUrl(t.number), label: "Voir mon ticket" },
    },
  );
}

// ---------------------------------------------------------------------------
// Nouveau commentaire → créateur (ou personne en charge si le créateur commente)
// ---------------------------------------------------------------------------
export async function notifyCommentAdded(ticketId: string, body: string, authorId: string, authorName: string) {
  const admin = createAdminClient();
  const { data: t } = await getTicketById(admin, ticketId);
  if (!t) return { ok: false, error: "Ticket introuvable" } as SendResult;

  let target: { email: string; first_name: string } | null = null;
  if (t.creator && t.creator.active && t.created_by !== authorId) target = t.creator;
  else if (t.assignee && t.assigned_to !== authorId) target = t.assignee;
  if (!target) return { ok: true, provider: "inutile" } as SendResult;

  const b = await branding();
  return compose(
    "comment_added",
    { ...ticketVars(t, b.siteName), auteur: authorName, commentaire: body, destinataire: target.first_name || target.email },
    { to: target.email, cta: { url: ticketUrl(t.number), label: "Voir le ticket" } },
  );
}

// ---------------------------------------------------------------------------
// Demander des infos → personne extérieure (lien sécurisé)
// ---------------------------------------------------------------------------
export async function sendInfoRequestEmail(opts: {
  ticket: TicketFull;
  to: string;
  message: string;
  responseUrl: string;
  expiresAt: Date;
  senderName: string;
  senderEmail: string;
}) {
  const b = await branding();
  return compose(
    "info_request",
    {
      ...ticketVars(opts.ticket, b.siteName),
      message: opts.message,
      expediteur: opts.senderName,
      lien_reponse: opts.responseUrl,
      expiration: formatDateTime(opts.expiresAt),
    },
    {
      to: opts.to,
      cta: { url: opts.responseUrl, label: "Répondre" },
      replyTo: opts.senderEmail,
      footerNote: `Ce lien personnel est valable jusqu'au ${formatDateTime(opts.expiresAt)}. Ne le transférez pas.`,
    },
  );
}

export async function notifyInfoReceived(ticketId: string, requestedBy: string | null, authorName: string, body: string) {
  if (!requestedBy) return { ok: true, provider: "inutile" } as SendResult;
  const admin = createAdminClient();
  const [{ data: t }, { data: requester }] = await Promise.all([
    getTicketById(admin, ticketId),
    admin.from("profiles").select("email, first_name, active").eq("id", requestedBy).maybeSingle(),
  ]);
  if (!t || !requester?.active) return { ok: true, provider: "inutile" } as SendResult;
  const b = await branding();
  return compose(
    "info_received",
    { ...ticketVars(t, b.siteName), auteur: authorName, commentaire: body, destinataire: requester.first_name || requester.email },
    { to: requester.email, cta: { url: ticketUrl(t.number), label: "Ouvrir le ticket" } },
  );
}

// ---------------------------------------------------------------------------
// Transférer le ticket
// ---------------------------------------------------------------------------
export async function sendForwardEmail(opts: { ticket: TicketFull; to: string; message: string; senderName: string; senderEmail: string }) {
  const b = await branding();
  const { files } = await ticketAttachments(opts.ticket.id);
  return compose(
    "forward",
    { ...ticketVars(opts.ticket, b.siteName), message: opts.message, expediteur: opts.senderName },
    {
      to: opts.to,
      accent: opts.ticket.criticality?.color,
      badge: opts.ticket.criticality ? { label: opts.ticket.criticality.label, color: opts.ticket.criticality.color } : null,
      details: ticketDetails(opts.ticket),
      attachments: files,
      replyTo: opts.senderEmail,
    },
  );
}

// ---------------------------------------------------------------------------
// Comptes : invitation et réinitialisation du mot de passe
// ---------------------------------------------------------------------------
export function passwordLink(hashedToken: string) {
  const params = new URLSearchParams({ token_hash: hashedToken, type: "recovery", next: "/reinitialiser-mot-de-passe" });
  return `${publicEnv.appUrl}/auth/confirm?${params.toString()}`;
}

export async function sendAccountEmail(kind: "invitation" | "password_reset", opts: { email: string; firstName: string; lastName: string; hashedToken: string }) {
  const link = passwordLink(opts.hashedToken);
  return compose(
    kind,
    { prenom: opts.firstName || opts.email, nom: opts.lastName, email: opts.email, lien: link },
    { to: opts.email, cta: { url: link, label: kind === "invitation" ? "Choisir mon mot de passe" : "Réinitialiser mon mot de passe" } },
  );
}
