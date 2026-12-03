import type { Database } from "@/lib/supabase/database.types";

export type Role = Database["public"]["Enums"]["user_role"];

export const PERMISSIONS = [
  "create_ticket",
  "view_all_tickets",
  "edit_ticket",
  "assign_ticket",
  "close_ticket",
  "delete_ticket",
  "view_dashboard",
  "export_data",
  "access_settings",
  "manage_indicators",
] as const;

export type Permission = (typeof PERMISSIONS)[number];

export const ROLE_LABELS: Record<Role, string> = {
  operateur: "Opérateur",
  methode: "Bureau Méthode",
  admin: "Administrateur",
};

export const ROLES: Role[] = ["operateur", "methode", "admin"];

export function isPermission(value: string): value is Permission {
  return (PERMISSIONS as readonly string[]).includes(value);
}

/** Rôles qui ont accès à l'espace Méthode (tickets de tous, dashboards, indicateurs, exports, paramètres). */
export const METHODE_ROLES: Role[] = ["methode", "admin"];

export function isMethodeRole(role: Role | null | undefined) {
  return !!role && METHODE_ROLES.includes(role);
}

/**
 * Les opérateurs ne peuvent jamais obtenir plus que ces droits : ils créent des tickets et suivent
 * uniquement les leurs. Règle également imposée en base (has_permission + contrainte sur role_permissions).
 */
export const OPERATOR_PERMISSIONS: readonly Permission[] = ["create_ticket"];

export function isPermissionAllowedForRole(role: Role, permission: Permission) {
  return role !== "operateur" || OPERATOR_PERMISSIONS.includes(permission);
}
