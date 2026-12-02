import type { Metadata } from "next";
import { AuthShell } from "@/components/auth/auth-shell";
import { ForgotForm } from "@/components/auth/forgot-form";
import { getAppearance } from "@/lib/settings";

export const metadata: Metadata = { title: "Mot de passe oublié" };

export default async function ForgotPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const [appearance, params] = await Promise.all([getAppearance(), searchParams]);
  return (
    <AuthShell appearance={appearance}>
      <ForgotForm expired={params.lien === "expire"} />
    </AuthShell>
  );
}
