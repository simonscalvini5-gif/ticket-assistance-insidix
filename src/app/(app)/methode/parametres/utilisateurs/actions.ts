"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { ActionError, assertPermission, runAction, type CurrentUser } from "@/lib/auth";
import { sendAccountEmail } from "@/lib/email/notify";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { friendlyError, isUuid } from "@/lib/utils";

const PATH = "/methode/parametres/utilisateurs";

const userSchema = z.object({
  first_name: z.string().trim().min(1, "Le prénom est obligatoire.").max(60),
  last_name: z.string().trim().min(1, "Le nom est obligatoire.").max(60),
  email: z.string().trim().toLowerCase().email("Adresse e-mail invalide."),
  role: z.enum(["operateur", "methode", "admin"]),
  workshop_id: z.string().uuid().nullable(),
  can_manage_settings: z.boolean(),
});
export type UserInput = z.input<typeof userSchema>;

async function audit(actor: CurrentUser, action: string, entityId: string, details: Record<string, unknown>) {
  await createAdminClient().from("audit_log").insert({
    actor_id: actor.id,
    actor_name: actor.fullName,
    action,
    entity: "profiles",
    entity_id: entityId,
    details: details as never,
  });
}

function requireAdminFor(actor: CurrentUser, role: string, canManage: boolean) {
  if (actor.role !== "admin" && (role === "admin" || canManage)) {
    throw new ActionError("Seul un administrateur peut créer un administrateur ou accorder le droit « Paramètres ».");
  }
}

async function targetProfile(id: string) {
  if (!isUuid(id)) throw new ActionError("Compte invalide.");
  const { data } = await createAdminClient().from("profiles").select("id, email, first_name, last_name, role, active, can_manage_settings").eq("id", id).maybeSingle();
  if (!data) throw new ActionError("Compte introuvable.");
  return data;
}

/** Création d'un compte : e-mail d'invitation pour choisir son mot de passe. */
export async function createUser(input: UserInput) {
  return runAction(async () => {
    const actor = await assertPermission("access_settings");
    const parsed = userSchema.safeParse(input);
    if (!parsed.success) throw new ActionError(parsed.error.issues[0].message);
    // Le droit « Paramètres » individuel n'a de sens que pour le Bureau Méthode (un opérateur ne voit que ses tickets).
    const v = { ...parsed.data, can_manage_settings: parsed.data.role === "methode" && parsed.data.can_manage_settings };
    requireAdminFor(actor, v.role, v.can_manage_settings);

    const admin = createAdminClient();
    const { data: exists } = await admin.from("profiles").select("id").eq("email", v.email).maybeSingle();
    if (exists) throw new ActionError("Un compte existe déjà avec cette adresse.");

    const { data, error } = await admin.auth.admin.createUser({
      email: v.email,
      email_confirm: true,
      app_metadata: { role: v.role, first_name: v.first_name, last_name: v.last_name, workshop_id: v.workshop_id, can_manage_settings: v.can_manage_settings },
      user_metadata: { first_name: v.first_name, last_name: v.last_name },
    });
    if (error || !data.user) throw new ActionError(error?.message?.includes("already") ? "Un compte existe déjà avec cette adresse." : "Création du compte impossible.");

    const { data: link } = await admin.auth.admin.generateLink({ type: "recovery", email: v.email });
    let mailed = false;
    if (link?.properties?.hashed_token) {
      const r = await sendAccountEmail("invitation", { email: v.email, firstName: v.first_name, lastName: v.last_name, hashedToken: link.properties.hashed_token });
      mailed = r.ok;
    }
    await audit(actor, "création", data.user.id, { libelle: v.email, changements: { role: v.role, invitation_envoyee: mailed } });
    revalidatePath(PATH);
    return { mailed };
  }, "Compte créé. Une invitation a été envoyée par e-mail.");
}

/** Modification : nom, rôle, atelier, droit « Paramètres » (contrôlé en base). */
export async function updateUser(id: string, input: Omit<UserInput, "email">) {
  return runAction(async () => {
    const actor = await assertPermission("access_settings");
    const parsed = userSchema.omit({ email: true }).safeParse(input);
    if (!parsed.success) throw new ActionError(parsed.error.issues[0].message);
    parsed.data.can_manage_settings = parsed.data.role === "methode" && parsed.data.can_manage_settings;
    const target = await targetProfile(id);
    if (target.role === "admin" && actor.role !== "admin") throw new ActionError("Seul un administrateur peut modifier un compte administrateur.");
    if (actor.role !== "admin" && (parsed.data.role === "admin" || parsed.data.can_manage_settings !== target.can_manage_settings)) {
      throw new ActionError("Seul un administrateur peut accorder le rôle administrateur ou le droit « Paramètres ».");
    }
    if (id === actor.id && parsed.data.role !== actor.role) throw new ActionError("Vous ne pouvez pas changer votre propre rôle.");

    const supabase = await createClient();
    const { data, error } = await supabase.from("profiles").update(parsed.data).eq("id", id).select("id");
    if (error) throw new ActionError(friendlyError(error));
    if (!data?.length) throw new ActionError("Modification refusée.");
    revalidatePath(PATH);
  }, "Compte mis à jour");
}

/** Désactiver / réactiver : bloque aussi la connexion côté authentification. */
export async function setUserActive(id: string, active: boolean) {
  return runAction(async () => {
    const actor = await assertPermission("access_settings");
    const target = await targetProfile(id);
    if (id === actor.id) throw new ActionError("Vous ne pouvez pas désactiver votre propre compte.");
    if (target.role === "admin" && actor.role !== "admin") throw new ActionError("Seul un administrateur peut désactiver un administrateur.");

    const supabase = await createClient();
    const { error } = await supabase.from("profiles").update({ active }).eq("id", id);
    if (error) throw new ActionError(friendlyError(error));
    await createAdminClient().auth.admin.updateUserById(id, { ban_duration: active ? "none" : "876000h" });
    revalidatePath(PATH);
  }, active ? "Compte réactivé" : "Compte désactivé");
}

/** Suppression : les tickets et l'historique sont conservés (nom de l'auteur mémorisé). */
export async function deleteUser(id: string) {
  return runAction(async () => {
    const actor = await assertPermission("access_settings");
    const target = await targetProfile(id);
    if (id === actor.id) throw new ActionError("Vous ne pouvez pas supprimer votre propre compte.");
    if (target.role === "admin" && actor.role !== "admin") throw new ActionError("Seul un administrateur peut supprimer un administrateur.");
    const admin = createAdminClient();
    if (target.role === "admin") {
      const { count } = await admin.from("profiles").select("id", { count: "exact", head: true }).eq("role", "admin").eq("active", true).neq("id", id);
      if (!count) throw new ActionError("Impossible de supprimer le dernier administrateur.");
    }
    const { error } = await admin.auth.admin.deleteUser(id);
    if (error) throw new ActionError(/administrateur/.test(error.message) ? error.message : "Suppression impossible.");
    await audit(actor, "suppression", id, { libelle: target.email, changements: { nom: `${target.first_name} ${target.last_name}`, role: target.role } });
    revalidatePath(PATH);
  }, "Compte supprimé. Ses tickets restent dans l'historique.");
}

/** Envoie un lien pour choisir un nouveau mot de passe (ou renvoie l'invitation). */
export async function sendPasswordReset(id: string) {
  return runAction(async () => {
    const actor = await assertPermission("access_settings");
    const target = await targetProfile(id);
    if (!target.active) throw new ActionError("Réactivez d'abord ce compte.");
    const admin = createAdminClient();
    const { data } = await admin.auth.admin.generateLink({ type: "recovery", email: target.email });
    if (!data?.properties?.hashed_token) throw new ActionError("Impossible de générer le lien.");
    const r = await sendAccountEmail("password_reset", { email: target.email, firstName: target.first_name, lastName: target.last_name, hashedToken: data.properties.hashed_token });
    if (!r.ok) throw new ActionError(`L'e-mail n'a pas pu partir : ${r.error}`);
    await audit(actor, "réinitialisation du mot de passe", id, { libelle: target.email });
  }, "Lien de réinitialisation envoyé par e-mail");
}
