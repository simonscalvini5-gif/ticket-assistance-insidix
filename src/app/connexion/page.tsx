import type { Metadata } from "next";
import { AuthShell } from "@/components/auth/auth-shell";
import { LoginForm } from "@/components/auth/login-form";
import { getAppearance } from "@/lib/settings";

export const metadata: Metadata = { title: "Connexion" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const [appearance, params] = await Promise.all([getAppearance(), searchParams]);
  const notice = params.raison === "desactive" ? "Votre compte a été désactivé. Contactez un administrateur." : undefined;
  return (
    <AuthShell appearance={appearance}>
      <LoginForm title={`${appearance.site_name} – accès atelier`} subtitle={appearance.welcome_message} next={params.suivant} notice={notice} />
    </AuthShell>
  );
}
