import type { Metadata } from "next";
import { ContactsEditor } from "@/components/settings/contacts-editor";
import { RecipientsEditor } from "@/components/settings/recipients-editor";
import { TemplatesEditor } from "@/components/settings/templates-editor";
import { LinkSettings } from "@/components/settings/link-settings";
import { requirePermission } from "@/lib/auth";
import { ALWAYS_ON_TEMPLATES } from "@/lib/email/notify";
import { createClient } from "@/lib/supabase/server";
import { DEFAULT_GENERAL, type GeneralSettings } from "@/lib/settings";

export const metadata: Metadata = { title: "E-mails et notifications" };

export default async function EmailsPage() {
  await requirePermission("access_settings");
  const supabase = await createClient();
  const [recipients, contacts, templates, crits, types, general] = await Promise.all([
    supabase.from("notification_recipients").select("id, email, name, criticality_id, request_type_id, active").order("created_at"),
    supabase.from("contacts").select("id, name, email, organization, category, phone, notes").order("name"),
    supabase.from("email_templates").select("key, label, description, subject, body, enabled, variables").order("key"),
    supabase.from("criticality_levels").select("id, label").order("position"),
    supabase.from("request_types").select("id, label").order("position"),
    supabase.from("app_settings").select("value").eq("key", "general").maybeSingle(),
  ]);
  const order = ["ticket_created", "status_changed", "comment_added", "info_request", "info_received", "forward", "invitation", "password_reset"];
  const sorted = [...(templates.data ?? [])].sort((a, b) => order.indexOf(a.key) - order.indexOf(b.key));

  return (
    <>
      <RecipientsEditor items={recipients.data ?? []} criticalities={crits.data ?? []} types={types.data ?? []} />
      <ContactsEditor items={contacts.data ?? []} />
      <TemplatesEditor items={sorted} alwaysOn={ALWAYS_ON_TEMPLATES} />
      <LinkSettings general={{ ...DEFAULT_GENERAL, ...((general.data?.value ?? {}) as Partial<GeneralSettings>) }} />
    </>
  );
}
