"use client";

import Link from "next/link";
import { useActionState } from "react";
import { ArrowLeft, CircleCheck, Send, TriangleAlert } from "lucide-react";
import { requestPasswordReset } from "@/app/connexion/actions";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/form";

export function ForgotForm({ expired }: { expired?: boolean }) {
  const [state, action, pending] = useActionState(requestPasswordReset, null);
  return (
    <form action={action} className="space-y-5">
      <div>
        <h2 className="text-2xl font-bold tracking-tight text-fg">Mot de passe oublié</h2>
        <p className="mt-1 text-muted">Indiquez votre adresse : vous recevrez un lien pour choisir un nouveau mot de passe.</p>
      </div>
      {expired && !state && (
        <p className="flex items-start gap-2 rounded-2xl bg-amber-500/10 px-4 py-3 text-sm font-medium text-amber-800 dark:text-amber-300">
          <TriangleAlert className="mt-0.5 size-4 shrink-0" />
          Ce lien n&apos;est plus valide (expiré ou déjà utilisé). Demandez-en un nouveau ci-dessous.
        </p>
      )}
      {state?.error && (
        <p role="alert" className="rounded-2xl bg-rose-500/10 px-4 py-3 text-sm font-medium text-rose-700 dark:text-rose-300">
          {state.error}
        </p>
      )}
      {state?.success ? (
        <p role="status" className="flex items-start gap-2 rounded-2xl bg-emerald-500/10 px-4 py-3 text-sm font-medium text-emerald-800 dark:text-emerald-300">
          <CircleCheck className="mt-0.5 size-4 shrink-0" />
          {state.success}
        </p>
      ) : (
        <>
          <Field label="Adresse e-mail" htmlFor="email" required>
            <Input id="email" name="email" type="email" autoComplete="email" inputMode="email" required />
          </Field>
          <Button type="submit" size="lg" className="w-full" loading={pending} icon={<Send className="size-5" />}>
            Recevoir le lien
          </Button>
        </>
      )}
      <Link href="/connexion" className="inline-flex items-center gap-2 text-sm font-semibold text-brand hover:underline">
        <ArrowLeft className="size-4" /> Retour à la connexion
      </Link>
    </form>
  );
}
