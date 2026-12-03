import type { Metadata } from "next";
import Link from "next/link";
import { AuthShell } from "@/components/auth/auth-shell";
import { ResetForm } from "@/components/auth/reset-form";
import { getAppearance } from "@/lib/settings";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Nouveau mot de passe" };

export default async function ResetPage() {
  const appearance = await getAppearance();
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  let firstName = "";
  if (data.user) {
    const { data: p } = await supabase.from("profiles").select("first_name").eq("id", data.user.id).maybeSingle();
    firstName = p?.first_name ?? "";
  }
  return (
    <AuthShell appearance={appearance}>
      {data.user?.email ? (
        <ResetForm email={data.user.email} firstName={firstName} />
      ) : (
        <div className="space-y-4">
          <h2 className="text-[22px] font-semibold tracking-[-0.015em] text-fg">Lien expiré</h2>
          <p className="text-muted">Ce lien n&apos;est plus valide. Demandez un nouveau lien pour choisir votre mot de passe.</p>
          <Link href="/mot-de-passe-oublie" className="font-semibold text-brand hover:underline">
            Recevoir un nouveau lien →
          </Link>
        </div>
      )}
    </AuthShell>
  );
}
