import type { Metadata } from "next";
import { RolesMatrix } from "@/components/settings/roles-matrix";
import { requirePermission } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Rôles et droits" };

export default async function RolesPage() {
  const user = await requirePermission("access_settings");
  const supabase = await createClient();
  const [perms, matrix] = await Promise.all([
    supabase.from("permissions").select("code, label, description").order("position"),
    supabase.from("role_permissions").select("role, permission, allowed"),
  ]);
  return <RolesMatrix permissions={perms.data ?? []} matrix={matrix.data ?? []} editable={user.role === "admin"} />;
}
