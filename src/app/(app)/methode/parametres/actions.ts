"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { ActionError, assertPermission, runAction } from "@/lib/auth";
import { ALWAYS_ON_TEMPLATES, type TemplateKey } from "@/lib/email/notify";
import { emailLayout } from "@/lib/email/layout";
import { renderTemplate } from "@/lib/email/render";
import { SAMPLE_VARS } from "@/lib/email/samples";
import { sendEmail } from "@/lib/email/send";
import { publicEnv } from "@/lib/env";
import { isPermission, isPermissionAllowedForRole } from "@/lib/permissions";
import { CHART_KEYS, KPI_KEYS } from "@/lib/dashboard/definitions";
import { DEFAULT_APPEARANCE, getAppearance } from "@/lib/settings";
import { createClient } from "@/lib/supabase/server";
import type { Json } from "@/lib/supabase/database.types";
import { ICON_NAMES } from "@/components/ui/dynamic-icon";
import { SYSTEM_FIELD_KEYS } from "@/lib/tickets/form";
import { friendlyError, isUuid } from "@/lib/utils";

const BASE = "/methode/parametres";
const hex = z.string().regex(/^#[0-9a-f]{6}$/i, "Couleur invalide (format #RRGGBB).");

function refresh(section: string) {
  revalidatePath(`${BASE}/${section}`);
  revalidatePath("/", "layout");
}

// ---------------------------------------------------------------------------
// Rôles et droits (administrateurs uniquement, contrôlé par la RLS)
// ---------------------------------------------------------------------------
export async function setRolePermission(role: "operateur" | "methode", permission: string, allowed: boolean) {
  return runAction(async () => {
    const user = await assertPermission("access_settings");
    if (user.role !== "admin") throw new ActionError("Seuls les administrateurs peuvent modifier les droits.");
    if (!["operateur", "methode"].includes(role) || !isPermission(permission)) throw new ActionError("Droit invalide.");
    if (allowed && !isPermissionAllowedForRole(role, permission)) {
      throw new ActionError("Les opérateurs ne voient que leurs propres tickets : ce droit est réservé au Bureau Méthode.");
    }
    const supabase = await createClient();
    const { error } = await supabase.from("role_permissions").upsert({ role, permission, allowed });
    if (error) throw new ActionError(friendlyError(error));
    refresh("roles");
  }, "Droit mis à jour");
}

// ---------------------------------------------------------------------------
// Listes paramétrables
// ---------------------------------------------------------------------------
const LIST_SCHEMAS = {
  workshops: z.object({ name: z.string().trim().min(1, "Nom obligatoire.").max(80) }),
  workstations: z.object({ name: z.string().trim().min(1, "Nom obligatoire.").max(80), workshop_id: z.string().uuid().nullable() }),
  machines: z.object({ name: z.string().trim().min(1, "Nom obligatoire.").max(80), workstation_id: z.string().uuid().nullable() }),
  resolution_causes: z.object({ label: z.string().trim().min(1, "Libellé obligatoire.").max(80) }),
  request_types: z.object({
    label: z.string().trim().min(1, "Libellé obligatoire.").max(80),
    description: z.string().trim().max(200).nullable(),
    icon: z.string().refine((i) => ICON_NAMES.includes(i), "Icône inconnue."),
    color: hex,
    is_suggestion: z.boolean(),
  }),
  ref_items: z.object({
    label: z.string().trim().min(1, "Libellé obligatoire.").max(80),
    list: z.enum(["version", "anomaly_cause", "nc_cause", "nc_origin", "service"]),
  }),
  criticality_levels: z.object({
    label: z.string().trim().min(1, "Libellé obligatoire.").max(40),
    description: z.string().trim().max(200).nullable(),
    emoji: z.string().trim().max(8).nullable(),
    color: hex,
    target_minutes: z.number().int().min(1, "Le délai cible doit être positif.").max(525600),
  }),
} as const;

export type ListTable = keyof typeof LIST_SCHEMAS;
const SECTION: Record<ListTable, string> = {
  workshops: "listes",
  workstations: "listes",
  machines: "listes",
  resolution_causes: "listes",
  request_types: "listes",
  criticality_levels: "criticite",
  ref_items: "indicateurs",
};

function slug(s: string) {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_|_$/g, "")
    .slice(0, 30);
}

export async function saveListItem(table: ListTable, id: string | null, values: Record<string, unknown>) {
  return runAction(async () => {
    await assertPermission("access_settings");
    const schema = LIST_SCHEMAS[table];
    if (!schema) throw new ActionError("Liste inconnue.");
    const parsed = schema.safeParse(values);
    if (!parsed.success) throw new ActionError(parsed.error.issues[0].message);
    const supabase = await createClient();
    const data = parsed.data as Record<string, unknown>;

    if (id) {
      if (!isUuid(id)) throw new ActionError("Élément invalide.");
      const { error } = await supabase.from(table).update(data as never).eq("id", id);
      if (error) throw new ActionError(friendlyError(error));
    } else {
      const { data: last } = await supabase.from(table).select("position").order("position", { ascending: false }).limit(1).maybeSingle();
      const insert = { ...data, position: ((last as { position?: number } | null)?.position ?? 0) + 1 } as Record<string, unknown>;
      if (table === "request_types" || table === "criticality_levels") insert.code = `${slug(String(data.label))}_${Date.now().toString(36)}`;
      const { error } = await supabase.from(table).insert(insert as never);
      if (error) throw new ActionError(friendlyError(error));
    }
    refresh(SECTION[table]);
  }, id ? "Modification enregistrée" : "Élément ajouté");
}

export async function setListItemHidden(table: ListTable, id: string, hidden: boolean) {
  return runAction(async () => {
    await assertPermission("access_settings");
    if (!isUuid(id) || !(table in LIST_SCHEMAS)) throw new ActionError("Élément invalide.");
    const supabase = await createClient();
    const { error } = await supabase.from(table).update({ hidden }).eq("id", id);
    if (error) throw new ActionError(friendlyError(error));
    refresh(SECTION[table]);
  }, hidden ? "Élément masqué" : "Élément de nouveau visible");
}

export async function reorderList(table: ListTable | "form_fields", ids: string[]) {
  return runAction(async () => {
    await assertPermission("access_settings");
    if (!(table in LIST_SCHEMAS) && table !== "form_fields") throw new ActionError("Liste inconnue.");
    if (!ids.every(isUuid)) throw new ActionError("Ordre invalide.");
    const supabase = await createClient();
    for (const [i, id] of ids.entries()) {
      const { error } = await supabase.from(table).update({ position: i + 1 }).eq("id", id);
      if (error) throw new ActionError(friendlyError(error));
    }
    refresh(table === "form_fields" ? "formulaire" : SECTION[table]);
  });
}

export async function deleteListItem(table: ListTable, id: string) {
  return runAction(async () => {
    await assertPermission("access_settings");
    if (!isUuid(id) || !(table in LIST_SCHEMAS)) throw new ActionError("Élément invalide.");
    const supabase = await createClient();
    const { error, count } = await supabase.from(table).delete({ count: "exact" }).eq("id", id);
    if (error) {
      if (error.code === "23503") throw new ActionError("Cet élément est utilisé par des tickets : masquez-le plutôt que de le supprimer.");
      throw new ActionError(friendlyError(error));
    }
    if (!count) throw new ActionError("Suppression refusée.");
    refresh(SECTION[table]);
  }, "Élément supprimé");
}

// ---------------------------------------------------------------------------
// Formulaire de ticket
// ---------------------------------------------------------------------------
const fieldSchema = z.object({
  label: z.string().trim().min(1, "Libellé obligatoire.").max(120),
  help_text: z.string().trim().max(200).nullable(),
  placeholder: z.string().trim().max(120).nullable(),
  type: z.enum(["text", "textarea", "list", "number", "date", "boolean", "photo"]),
  step: z.enum(["localisation", "description", "impact", "pieces_jointes"]),
  applies_to: z.enum(["all", "probleme", "suggestion"]),
  required: z.boolean(),
  visible: z.boolean(),
  options: z.array(z.string().trim().min(1).max(80)).max(40),
});

export async function saveFormField(id: string | null, values: z.input<typeof fieldSchema>) {
  return runAction(async () => {
    await assertPermission("access_settings");
    const parsed = fieldSchema.safeParse(values);
    if (!parsed.success) throw new ActionError(parsed.error.issues[0].message);
    const v = parsed.data;
    if (v.type === "list" && v.options.length < 2) throw new ActionError("Une liste de choix doit avoir au moins 2 options.");
    const options = v.options.map((o) => ({ value: slug(o) || o, label: o })) as NonNullable<Json>;
    const supabase = await createClient();

    if (id) {
      const { data: current } = await supabase.from("form_fields").select("is_system, locked, type").eq("id", id).maybeSingle();
      if (!current) throw new ActionError("Champ introuvable.");
      const patch: Record<string, unknown> = { label: v.label, help_text: v.help_text, placeholder: v.placeholder, required: v.required, visible: v.visible };
      if (current.locked) {
        patch.required = true;
        patch.visible = true;
      }
      if (!current.is_system) Object.assign(patch, { type: v.type, step: v.step, applies_to: v.applies_to, options });
      else if (!current.locked) patch.applies_to = v.applies_to;
      if (current.is_system && current.type === "list") delete patch.options;
      const { error } = await supabase.from("form_fields").update(patch as never).eq("id", id);
      if (error) throw new ActionError(friendlyError(error));
    } else {
      let key = slug(v.label) || "champ";
      if (!/^[a-z]/.test(key)) key = `c_${key}`;
      if ((SYSTEM_FIELD_KEYS as readonly string[]).includes(key)) key = `c_${key}`;
      const { data: same } = await supabase.from("form_fields").select("key").like("key", `${key}%`);
      if (same?.some((s) => s.key === key)) key = `${key}_${(same?.length ?? 0) + 1}`;
      const { data: last } = await supabase.from("form_fields").select("position").eq("step", v.step).order("position", { ascending: false }).limit(1).maybeSingle();
      const { error } = await supabase.from("form_fields").insert({ ...v, key, options, is_system: false, locked: false, position: (last?.position ?? 0) + 1 });
      if (error) throw new ActionError(friendlyError(error));
    }
    refresh("formulaire");
  }, id ? "Champ modifié" : "Champ ajouté à la trame");
}

export async function toggleFormField(id: string, patch: { required?: boolean; visible?: boolean }) {
  return runAction(async () => {
    await assertPermission("access_settings");
    const supabase = await createClient();
    const { data: current } = await supabase.from("form_fields").select("locked").eq("id", id).maybeSingle();
    if (!current) throw new ActionError("Champ introuvable.");
    if (current.locked) throw new ActionError("Ce champ est indispensable : il reste obligatoire et visible.");
    const { error } = await supabase.from("form_fields").update(patch).eq("id", id);
    if (error) throw new ActionError(friendlyError(error));
    refresh("formulaire");
  });
}

export async function deleteFormField(id: string) {
  return runAction(async () => {
    await assertPermission("access_settings");
    const supabase = await createClient();
    const { data: current } = await supabase.from("form_fields").select("is_system").eq("id", id).maybeSingle();
    if (!current) throw new ActionError("Champ introuvable.");
    if (current.is_system) throw new ActionError("Les champs d'origine ne peuvent pas être supprimés : masquez-les.");
    const { error } = await supabase.from("form_fields").delete().eq("id", id);
    if (error) throw new ActionError(friendlyError(error));
    refresh("formulaire");
  }, "Champ supprimé (les valeurs déjà saisies restent dans les tickets)");
}

// ---------------------------------------------------------------------------
// E-mails : destinataires, contacts, modèles
// ---------------------------------------------------------------------------
const recipientSchema = z.object({
  email: z.string().trim().toLowerCase().email("Adresse e-mail invalide."),
  name: z.string().trim().max(120).nullable(),
  criticality_id: z.string().uuid().nullable(),
  request_type_id: z.string().uuid().nullable(),
  active: z.boolean(),
});

export async function saveRecipient(id: string | null, values: z.input<typeof recipientSchema>) {
  return runAction(async () => {
    await assertPermission("access_settings");
    const parsed = recipientSchema.safeParse(values);
    if (!parsed.success) throw new ActionError(parsed.error.issues[0].message);
    const supabase = await createClient();
    const { error } = id
      ? await supabase.from("notification_recipients").update(parsed.data).eq("id", id)
      : await supabase.from("notification_recipients").insert(parsed.data);
    if (error) throw new ActionError(friendlyError(error));
    refresh("emails");
  }, id ? "Destinataire modifié" : "Destinataire ajouté");
}

export async function deleteRecipient(id: string) {
  return runAction(async () => {
    await assertPermission("access_settings");
    const supabase = await createClient();
    const { error } = await supabase.from("notification_recipients").delete().eq("id", id);
    if (error) throw new ActionError(friendlyError(error));
    refresh("emails");
  }, "Destinataire supprimé");
}

const contactSchema = z.object({
  name: z.string().trim().min(1, "Nom obligatoire.").max(120),
  email: z.string().trim().toLowerCase().email("Adresse e-mail invalide."),
  organization: z.string().trim().max(120).nullable(),
  category: z.enum(["interne", "fournisseur", "maintenance", "autre"]),
  phone: z.string().trim().max(40).nullable(),
  notes: z.string().trim().max(500).nullable(),
});

export async function saveContact(id: string | null, values: z.input<typeof contactSchema>) {
  return runAction(async () => {
    await assertPermission("access_settings");
    const parsed = contactSchema.safeParse(values);
    if (!parsed.success) throw new ActionError(parsed.error.issues[0].message);
    const supabase = await createClient();
    const { error } = id ? await supabase.from("contacts").update(parsed.data).eq("id", id) : await supabase.from("contacts").insert(parsed.data);
    if (error) throw new ActionError(friendlyError(error));
    refresh("emails");
  }, id ? "Contact modifié" : "Contact ajouté");
}

export async function deleteContact(id: string) {
  return runAction(async () => {
    await assertPermission("access_settings");
    const supabase = await createClient();
    const { error } = await supabase.from("contacts").delete().eq("id", id);
    if (error) throw new ActionError(friendlyError(error));
    refresh("emails");
  }, "Contact supprimé");
}

export async function saveTemplate(key: string, values: { subject: string; body: string; enabled: boolean }) {
  return runAction(async () => {
    await assertPermission("access_settings");
    const subject = values.subject.trim();
    const body = values.body.trim();
    if (subject.length < 3) throw new ActionError("L'objet est trop court.");
    if (body.length < 10) throw new ActionError("Le texte est trop court.");
    if (subject.length > 200 || body.length > 8000) throw new ActionError("Texte trop long.");
    const enabled = ALWAYS_ON_TEMPLATES.includes(key as TemplateKey) ? true : values.enabled;
    const supabase = await createClient();
    const { error } = await supabase.from("email_templates").update({ subject, body, enabled }).eq("key", key);
    if (error) throw new ActionError(friendlyError(error));
    refresh("emails");
  }, "Modèle enregistré");
}



/** Envoie le modèle (avec des données d'exemple) à l'utilisateur connecté. */
export async function sendTestEmail(values: { subject: string; body: string }) {
  return runAction(async () => {
    const user = await assertPermission("access_settings");
    const a = await getAppearance();
    const vars: Record<string, string> = { ...SAMPLE_VARS, site: a.site_name };
    const subject = `[TEST] ${renderTemplate(values.subject, vars)}`;
    const text = renderTemplate(values.body, vars);
    const html = emailLayout({
      branding: { siteName: a.site_name, logoUrl: a.logo_url || `${publicEnv.appUrl}/logo-tdm.png`, primaryColor: a.primary_color, appUrl: publicEnv.appUrl },
      bodyText: text,
      cta: { url: vars.lien, label: "Ouvrir le ticket" },
    });
    const r = await sendEmail({ to: user.email, subject, html, text });
    if (!r.ok) throw new ActionError(`Envoi impossible : ${r.error}`);
  }, "E-mail de test envoyé à votre adresse");
}

// ---------------------------------------------------------------------------
// Réglages (apparence, dashboard, général)
// ---------------------------------------------------------------------------
const appearanceSchema = z.object({
  site_name: z.string().trim().min(2, "Nom du site trop court.").max(60),
  welcome_message: z.string().trim().max(400),
  primary_color: hex,
  logo_url: z.string().url().max(500).nullable(),
});
const dashboardSchema = z.object({
  kpis: z.array(z.enum(KPI_KEYS as [string, ...string[]])).max(KPI_KEYS.length),
  charts: z.array(z.enum(CHART_KEYS as [string, ...string[]])).max(CHART_KEYS.length),
  objectives: z.object({
    on_time_rate: z.number().min(0).max(100),
    avg_take_minutes: z.number().min(1).max(100000),
    avg_resolution_hours: z.number().min(1).max(100000),
  }),
});
const generalSchema = z.object({
  ticket_prefix: z.string().trim().regex(/^[A-Z0-9]{1,8}$/, "Préfixe : 1 à 8 lettres majuscules ou chiffres."),
  info_request_expiry_days: z.number().int().min(1).max(60),
  info_request_max_uses: z.number().int().min(1).max(20),
  archive_after_days: z.number().int().min(7).max(3650),
});

const indicatorItem = z.object({ objective: z.number().min(0).max(100000), alert: z.number().min(0).max(100000), sense: z.enum(["hausse", "baisse"]) });
const indicatorsSchema = z.object({
  year: z.number().int().min(2000).max(2100),
  delay_mode: z.enum(["calendaires", "ouvres"]),
  include_suggestions: z.boolean(),
  items: z.record(z.enum(["delai_respect", "qualite_anomalies", "reactivite_delai", "reactivite_attente", "nc_delai", "nc_volume", "nc_ratio"]), indicatorItem),
});

export async function saveAppSettings(key: "appearance" | "dashboard" | "general" | "indicators", value: unknown) {
  return runAction(async () => {
    await assertPermission("access_settings");
    const schema = key === "appearance" ? appearanceSchema : key === "dashboard" ? dashboardSchema : key === "indicators" ? indicatorsSchema : generalSchema;
    const parsed = schema.safeParse(value);
    if (!parsed.success) throw new ActionError(parsed.error.issues[0].message);
    const supabase = await createClient();
    const { data: current } = await supabase.from("app_settings").select("value").eq("key", key).maybeSingle();
    const merged = { ...((current?.value as Record<string, unknown>) ?? {}), ...(parsed.data as Record<string, unknown>) };
    if (key === "appearance" && !merged.site_name) merged.site_name = DEFAULT_APPEARANCE.site_name;
    const { error } = await supabase.from("app_settings").update({ value: merged as NonNullable<Json> }).eq("key", key);
    if (error) throw new ActionError(friendlyError(error));
    revalidatePath("/", "layout");
    revalidatePath("/methode/dashboard");
  }, "Réglages enregistrés");
}

// ---------------------------------------------------------------------------
// Données : archivage
// ---------------------------------------------------------------------------
export async function archiveOldTickets(days: number) {
  return runAction(async () => {
    await assertPermission("access_settings");
    if (!Number.isInteger(days) || days < 7) throw new ActionError("Durée invalide.");
    const supabase = await createClient();
    const before = new Date(Date.now() - days * 24 * 3600_000).toISOString();
    const { data, error } = await supabase
      .from("tickets")
      .update({ archived: true })
      .in("status", ["cloture", "rejete"])
      .eq("archived", false)
      .lt("closed_at", before)
      .select("id");
    if (error) throw new ActionError(friendlyError(error));
    revalidatePath("/methode");
    refresh("donnees");
    return { count: data?.length ?? 0 };
  });
}
