"use client";

import { useActionState } from "react";
import { KeyRound } from "lucide-react";
import { updatePassword } from "@/app/connexion/actions";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/form";
import { PasswordInput } from "./password-input";

export function ResetForm({ email, firstName }: { email: string; firstName: string }) {
  const [state, action, pending] = useActionState(updatePassword, null);
  return (
    <form action={action} className="space-y-5">
      <div>
        <h2 className="text-[22px] font-semibold tracking-[-0.015em] text-fg">Choisissez votre mot de passe</h2>
        <p className="mt-1.5 text-[14px] text-muted">
          {firstName ? `${firstName}, ` : ""}compte <strong className="text-fg">{email}</strong>
        </p>
      </div>
      {state?.error && (
        <p role="alert" className="border-l-2 border-danger bg-danger/[0.08] px-4 py-3 text-[13.5px] text-fg [&>svg]:text-danger">
          {state.error}
        </p>
      )}
      <input type="text" name="username" autoComplete="username" defaultValue={email} hidden readOnly />
      <Field label="Nouveau mot de passe" htmlFor="password" required hint="8 caractères minimum, avec au moins une lettre et un chiffre.">
        <PasswordInput id="password" name="password" autoComplete="new-password" required minLength={8} />
      </Field>
      <Field label="Confirmez le mot de passe" htmlFor="confirm" required>
        <PasswordInput id="confirm" name="confirm" autoComplete="new-password" required minLength={8} />
      </Field>
      <Button type="submit" size="lg" className="w-full" loading={pending} icon={<KeyRound className="size-4" />}>
        Enregistrer et me connecter
      </Button>
    </form>
  );
}
