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
