"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect } from "react";
import { toast } from "sonner";

const MESSAGES: Record<string, { type: "success" | "error" | "info"; text: string }> = {
  "acces:refuse": { type: "error", text: "Vous n'avez pas accès à cette page." },
  "bienvenue:1": { type: "success", text: "Mot de passe enregistré. Bienvenue !" },
  "cree:1": { type: "success", text: "Ticket envoyé ! Le Bureau Méthode a été prévenu." },
};

/** Affiche un message ponctuel transmis par l'URL (?acces=refuse, ?bienvenue=1…) puis nettoie l'URL. */
export function QueryToasts() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  useEffect(() => {
    let changed = false;
    const next = new URLSearchParams(params.toString());
    for (const [key, value] of params.entries()) {
      const msg = MESSAGES[`${key}:${value}`];
      if (msg) {
        toast[msg.type](msg.text);
        next.delete(key);
        changed = true;
      }
    }
    if (changed) router.replace(next.size ? `${pathname}?${next}` : pathname, { scroll: false });
  }, [params, pathname, router]);
  return null;
}
