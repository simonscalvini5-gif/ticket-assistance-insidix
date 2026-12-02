import type { Metadata } from "next";
import { AppearanceForm } from "@/components/settings/appearance-form";
import { requirePermission } from "@/lib/auth";
import { getAppearance } from "@/lib/settings";

export const metadata: Metadata = { title: "Apparence" };

export default async function AppearancePage() {
  await requirePermission("access_settings");
  return <AppearanceForm appearance={await getAppearance()} />;
}
