"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { toast } from "sonner";

type Result<T = unknown> = { ok: true; message?: string; data?: T } | { ok: false; error: string };

/** Exécute une action serveur avec notification et rafraîchissement de la page. */
export function useRun() {
  const [pending, start] = useTransition();
  const router = useRouter();
  function run<T>(fn: () => Promise<Result<T>>, onSuccess?: (data?: T) => void) {
    start(async () => {
      const r = await fn();
      if (!r.ok) {
        toast.error(r.error);
        return;
      }
      if (r.message) toast.success(r.message);
      onSuccess?.(r.data);
      router.refresh();
    });
  }
  return { pending, run };
}
