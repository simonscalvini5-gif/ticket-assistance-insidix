import type { Metadata } from "next";
import { CriticalityEditor } from "@/components/settings/criticality-editor";
import { requirePermission } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Criticité et délais" };

export default async function CriticalityPage() {
  await requirePermission("access_settings");
  const supabase = await createClient();
  const { data } = await supabase.from("criticality_levels").select("id, label, description, emoji, color, target_minutes, hidden, position").order("position");
  return <CriticalityEditor items={data ?? []} />;
}
