"use client";

import Link from "next/link";
import { useActionState } from "react";
import { ArrowRight, Mail, TriangleAlert } from "lucide-react";
import { login } from "@/app/connexion/actions";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/form";
import { PasswordInput } from "./password-input";

export function LoginForm({ title, subtitle, next, notice }: { title: string; subtitle?: string; next?: string; notice?: string }) {
  const [state, action, pending] = useActionState(login, null);
  return (
    <form action={action} className="space-y-5" noValidate>
      <div>
        <h2 className="text-[19px] font-semibold text-fg">{title}</h2>
        {subtitle && <p className="mt-1 text-[14px] leading-relaxed text-muted">{subtitle}</p>}
      </div>
      {notice && !state?.error && (
        <p className="flex items-start gap-2.5 border-l-2 border-warning bg-warning/[0.08] px-4 py-3 text-[13.5px] text-fg [&>svg]:text-warning">
          <TriangleAlert className="mt-0.5 size-4 shrink-0" />
          {notice}
        </p>
      )}
      {state?.error && (
        <p role="alert" className="flex items-start gap-2.5 border-l-2 border-danger bg-danger/[0.08] px-4 py-3 text-[13.5px] text-fg [&>svg]:text-danger">
          <TriangleAlert className="mt-0.5 size-4 shrink-0" />
          {state.error}
        </p>
      )}
      <input type="hidden" name="suivant" value={next ?? ""} />
      <Field label="Adresse e-mail" htmlFor="email" required>
        <div className="relative">
          <Mail className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-subtle" />
          <Input
            id="email"
            name="email"
            type="email"
            autoComplete="username"
            inputMode="email"
            placeholder="prenom.nom@entreprise.fr"
            defaultValue={state?.fields?.email}
            className="pl-10"
            required
            aria-invalid={!!state?.error || undefined}
          />
        </div>
      </Field>
      <Field label="Mot de passe" htmlFor="password" required>
        <PasswordInput id="password" name="password" autoComplete="current-password" required aria-invalid={!!state?.error || undefined} />
      </Field>
      <div className="flex justify-end">
        <Link href="/mot-de-passe-oublie" className="text-[13px] font-medium text-brand hover:underline">
          Mot de passe oublié ?
        </Link>
      </div>
      <Button type="submit" size="lg" className="w-full" loading={pending} icon={<ArrowRight className="size-4" />}>
        Se connecter
      </Button>
    </form>
  );
}
