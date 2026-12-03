import "server-only";
import { cache } from "react";
import { redirect, unstable_rethrow } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { PERMISSIONS, isMethodeRole, isPermissionAllowedForRole, type Permission, type Role } from "@/lib/permissions";

export type CurrentUser = {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  fullName: string;
  role: Role;
  workshopId: string | null;
  canManageSettings: boolean;
  permissions: Permission[];
};

/** Utilisateur connecté + droits effectifs (mis en cache pour la durée de la requête). */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return null;

  const { data: profile } = await supabase
    .from("profiles")
    .select("id, email, first_name, last_name, role, workshop_id, can_manage_settings, active")
    .eq("id", auth.user.id)
    .maybeSingle();
  if (!profile || !profile.active) return null;

  let permissions: Permission[];
  if (profile.role === "admin") {
    permissions = [...PERMISSIONS];
  } else {
    const { data: rows } = await supabase
      .from("role_permissions")
      .select("permission, allowed")
      .eq("role", profile.role)
      .eq("allowed", true);
    permissions = (rows ?? []).map((r) => r.permission).filter((p): p is Permission => (PERMISSIONS as readonly string[]).includes(p));
    if (profile.can_manage_settings && !permissions.includes("access_settings")) permissions.push("access_settings");
    // Un opérateur ne voit que ses tickets : aucun droit de l'espace Méthode, quoi qu'indique la base.
    permissions = permissions.filter((p) => isPermissionAllowedForRole(profile.role, p));
  }

  const fullName = `${profile.first_name} ${profile.last_name}`.trim() || profile.email;
  return {
    id: profile.id,
    email: profile.email,
    firstName: profile.first_name,
    lastName: profile.last_name,
    fullName,
    role: profile.role,
    workshopId: profile.workshop_id,
    canManageSettings: profile.can_manage_settings,
    permissions,
  };
});

export function can(user: Pick<CurrentUser, "permissions"> | null | undefined, permission: Permission) {
  return !!user && user.permissions.includes(permission);
}

/** Page d'arrivée de la rubrique Tickets selon les droits. */
export function ticketsHome(user: Pick<CurrentUser, "permissions">) {
  if (can(user, "view_all_tickets")) return "/methode";
  if (can(user, "view_dashboard")) return "/methode/dashboard/tickets";
  return "/accueil";
}

/** Garde de page : redirige vers la connexion si besoin (compte inexistant ou désactivé). */
export async function requireUser(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) {
    const supabase = await createClient();
    const { data } = await supabase.auth.getUser();
    // Session valide mais compte désactivé : on déconnecte proprement.
    if (data.user) redirect("/auth/deconnexion?raison=desactive");
    redirect("/connexion");
  }
  return user;
}

/** Garde de page : exige un droit, sinon retour à l'accueil avec un message. */
export async function requirePermission(permission: Permission): Promise<CurrentUser> {
  const user = await requireUser();
  if (!can(user, permission)) redirect("/accueil?acces=refuse");
  return user;
}

/** Garde de l'espace Méthode : réservé au Bureau Méthode et aux administrateurs. */
export async function requireMethode(): Promise<CurrentUser> {
  const user = await requireUser();
  if (!isMethodeRole(user.role)) redirect("/accueil?acces=refuse");
  return user;
}

/** Pour les actions serveur : renvoie l'utilisateur ou lève une erreur lisible. */
export async function assertPermission(permission?: Permission): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) throw new ActionError("Votre session a expiré. Reconnectez-vous.");
  if (permission && !can(user, permission)) throw new ActionError("Vous n'avez pas les droits nécessaires pour cette action.");
  return user;
}

/** Pour les actions serveur réservées au Bureau Méthode et aux administrateurs. */
export async function assertMethode(): Promise<CurrentUser> {
  const user = await assertPermission();
  if (!isMethodeRole(user.role)) throw new ActionError("Réservé au Bureau Méthode et aux administrateurs.");
  return user;
}

export class ActionError extends Error {}

export type ActionResult<T = undefined> = { ok: true; data?: T; message?: string } | { ok: false; error: string };

/** Enveloppe une action serveur : renvoie toujours un résultat sérialisable, jamais une exception brute. */
export async function runAction<T>(fn: () => Promise<T>, success?: string): Promise<ActionResult<T>> {
  try {
    const data = await fn();
    return { ok: true, data, message: success };
  } catch (e) {
    // Les redirections Next.js doivent être propagées
    unstable_rethrow(e);
    if (e instanceof ActionError) return { ok: false, error: e.message };
    console.error("[action]", e);
    return { ok: false, error: "Une erreur inattendue est survenue. Réessayez ou contactez un administrateur." };
  }
}
