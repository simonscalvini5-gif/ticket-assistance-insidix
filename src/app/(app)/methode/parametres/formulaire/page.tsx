import type { Metadata } from "next";
import { FormFieldsEditor } from "@/components/settings/form-fields-editor";
import { requirePermission } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Formulaire de ticket" };

export default async function FormPage() {
  await requirePermission("access_settings");
  const supabase = await createClient();
  const { data } = await supabase.from("form_fields").select("*").order("position");
  return <FormFieldsEditor fields={data ?? []} />;
}
