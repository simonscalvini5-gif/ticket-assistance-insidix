import type { Metadata } from "next";
import { DashboardSettingsForm } from "@/components/settings/dashboard-settings-form";
import { requirePermission } from "@/lib/auth";
import { getDashboardSettings } from "@/lib/settings";

export const metadata: Metadata = { title: "Réglages du dashboard" };

export default async function DashboardSettingsPage() {
  await requirePermission("access_settings");
  return <DashboardSettingsForm settings={await getDashboardSettings()} />;
}
