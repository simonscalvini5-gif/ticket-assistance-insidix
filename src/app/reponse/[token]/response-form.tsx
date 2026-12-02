"use client";

import { CircleCheckBig, Send } from "lucide-react";
import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Field, Textarea } from "@/components/ui/form";
import { submitResponse } from "./actions";

export function ResponseForm({ token }: { token: string }) {
  const [state, action, pending] = useActionState(submitResponse, null);
  if (state?.done) {
    return (
      <div className="py-6 text-center">
        <div className="mx-auto grid size-20 place-items-center rounded-full bg-emerald-500 text-white shadow-lg">
          <CircleCheckBig className="size-11" />
        </div>
        <h2 className="mt-5 text-2xl font-bold text-fg">Merci, votre réponse a été transmise.</h2>
        <p className="mt-2 text-muted">Elle a été ajoutée au ticket. Vous pouvez fermer cette page.</p>
      </div>
    );
  }
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="token" value={token} />
      {state?.error && (
        <p role="alert" className="rounded-2xl bg-rose-500/10 px-4 py-3 text-sm font-medium text-rose-700 dark:text-rose-300">
          {state.error}
        </p>
      )}
      <Field label="Votre réponse" htmlFor="body" required>
        <Textarea id="body" name="body" rows={7} maxLength={5000} required placeholder="Écrivez votre réponse ici…" />
      </Field>
      <Button type="submit" size="lg" className="w-full sm:w-auto" loading={pending} icon={<Send className="size-5" />}>
        Envoyer ma réponse
      </Button>
    </form>
  );
}
