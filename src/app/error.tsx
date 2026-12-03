"use client";

import { TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="grid min-h-dvh place-items-center px-4">
      <div className="glass w-full max-w-md rounded-xl p-8 sm:p-10">
        <TriangleAlert className="size-6 text-danger" strokeWidth={1.75} />
        <h1 className="mt-4 text-[22px] font-semibold tracking-[-0.015em] text-fg">Un problème est survenu</h1>
        <p className="mt-2 text-[14px] text-muted">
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
