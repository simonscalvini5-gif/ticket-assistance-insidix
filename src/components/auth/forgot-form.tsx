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
        <h2 className="text-[22px] font-semibold tracking-[-0.015em] text-fg">Mot de passe oublié</h2>
        <p className="mt-1.5 text-[14px] text-muted">Indiquez votre adresse : vous recevrez un lien pour choisir un nouveau mot de passe.</p>
      </div>
      {expired && !state && (
        <p className="flex items-start gap-2.5 border-l-2 border-warning bg-warning/[0.08] px-4 py-3 text-[13.5px] text-fg [&>svg]:text-warning">
          <TriangleAlert className="mt-0.5 size-4 shrink-0" />
          Ce lien n&apos;est plus valide (expiré ou déjà utilisé). Demandez-en un nouveau ci-dessous.
        </p>
      )}
      {state?.error && (
        <p role="alert" className="border-l-2 border-danger bg-danger/[0.08] px-4 py-3 text-[13.5px] text-fg [&>svg]:text-danger">
          {state.error}
        </p>
      )}
      {state?.success ? (
        <p role="status" className="flex items-start gap-2.5 border-l-2 border-success bg-success/[0.08] px-4 py-3 text-[13.5px] text-fg [&>svg]:text-success">
          <CircleCheck className="mt-0.5 size-4 shrink-0" />
          {state.success}
        </p>
      ) : (
        <>
          <Field label="Adresse e-mail" htmlFor="email" required>
            <Input id="email" name="email" type="email" autoComplete="email" inputMode="email" required />
          </Field>
          <Button type="submit" size="lg" className="w-full" loading={pending} icon={<Send className="size-4" />}>
            Recevoir le lien
          </Button>
        </>
      )}
      <Link href="/connexion" className="inline-flex items-center gap-2 text-[13px] font-medium text-brand hover:underline">
        <ArrowLeft className="size-4" /> Retour à la connexion
      </Link>
    </form>
  );
}
