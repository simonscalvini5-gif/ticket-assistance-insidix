"use client";

import { TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="grid min-h-dvh place-items-center px-4">
      <div className="glass max-w-md rounded-4xl p-10 text-center">
        <div className="mx-auto mb-5 grid size-16 place-items-center rounded-3xl bg-rose-500/10 text-rose-600">
          <TriangleAlert className="size-8" />
        </div>
        <h1 className="text-2xl font-bold text-fg">Oups, un problème est survenu</h1>
        <p className="mt-2 text-muted">
          La page n&apos;a pas pu s&apos;afficher. Réessayez ; si le problème persiste, prévenez un administrateur
          {error.digest ? ` (code ${error.digest})` : ""}.
        </p>
        <Button className="mt-6" onClick={reset}>
          Réessayer
        </Button>
      </div>
    </main>
  );
}
