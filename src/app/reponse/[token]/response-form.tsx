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
      <div className="py-4">
        <CircleCheckBig className="size-7 text-success" strokeWidth={1.75} />
        <h2 className="mt-4 text-[22px] font-semibold tracking-[-0.015em] text-fg">Merci, votre réponse a été transmise.</h2>
        <p className="mt-2 text-muted">Elle a été ajoutée au ticket. Vous pouvez fermer cette page.</p>
      </div>
    );
  }
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="token" value={token} />
      {state?.error && (
        <p role="alert" className="border-l-2 border-danger bg-danger/[0.08] px-4 py-3 text-[13.5px] text-fg [&>svg]:text-danger">
          {state.error}
        </p>
      )}
      <Field label="Votre réponse" htmlFor="body" required>
        <Textarea id="body" name="body" rows={7} maxLength={5000} required placeholder="Écrivez votre réponse ici…" />
      </Field>
      <Button type="submit" size="lg" className="w-full sm:w-auto" loading={pending} icon={<Send className="size-4" />}>
        Envoyer ma réponse
      </Button>
    </form>
  );
}
