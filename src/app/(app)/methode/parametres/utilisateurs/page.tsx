import type { Metadata } from "next";
import { UsersManager } from "@/components/settings/users-manager";
import { requirePermission } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Utilisateurs" };

export default async function UsersPage() {
  const user = await requirePermission("access_settings");
  const supabase = await createClient();
  const [profiles, workshops, counts] = await Promise.all([
    supabase.from("profiles").select("id, email, first_name, last_name, role, workshop_id, can_manage_settings, active, created_at").order("last_name"),
    supabase.from("workshops").select("id, name").order("position"),
    supabase.from("tickets").select("created_by"),
  ]);
  const ticketCount = new Map<string, number>();
  for (const t of counts.data ?? []) if (t.created_by) ticketCount.set(t.created_by, (ticketCount.get(t.created_by) ?? 0) + 1);

  return (
    <UsersManager
      currentUser={{ id: user.id, isAdmin: user.role === "admin" }}
      users={(profiles.data ?? []).map((p) => ({ ...p, tickets: ticketCount.get(p.id) ?? 0 }))}
      workshops={workshops.data ?? []}
    />
  );
}
