"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { toast } from "sonner";
import { revokeInfoRequest } from "@/app/(app)/tickets/[numero]/actions";
import { formatDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";

type Item = {
  id: string;
  recipient_email: string;
  recipient_name: string | null;
  created_at: string;
  expires_at: string;
  answered_at: string | null;
  use_count: number;
  max_uses: number;
  revoked: boolean;
  requested_by_name: string | null;
};

export function InfoRequestList({ items }: { items: Item[] }) {
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <ul className="space-y-3">
      {items.map((r) => {
        const expired = new Date(r.expires_at).getTime() < Date.now();
        const exhausted = r.use_count >= r.max_uses;
        const state = r.revoked ? "Désactivé" : r.answered_at ? (exhausted || expired ? "Répondu" : "Répondu · lien actif") : expired ? "Expiré" : "En attente";
        const active = !r.revoked && !expired && !exhausted;
        return (
          <li key={r.id} className="rounded-2xl bg-sunken px-3.5 py-3">
            <div className="flex items-start justify-between gap-2">
              <p className="min-w-0 truncate text-sm font-semibold text-fg">{r.recipient_name || r.recipient_email}</p>
              <span
                className={cn(
                  "shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold",
                  r.answered_at ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300" : active ? "bg-amber-500/15 text-amber-800 dark:text-amber-300" : "bg-fg/5 text-subtle",
                )}
              >
                {state}
              </span>
            </div>
            <p className="mt-0.5 text-xs text-subtle">
              Envoyée le {formatDateTime(r.created_at)} par {r.requested_by_name ?? "—"}
              {r.answered_at ? ` · réponse le ${formatDateTime(r.answered_at)}` : ` · expire le ${formatDateTime(r.expires_at)}`}
            </p>
            {active && (
              <button
                type="button"
                disabled={pending}
                onClick={() =>
                  start(async () => {
                    const res = await revokeInfoRequest(r.id);
                    if (!res.ok) toast.error(res.error);
                    else {
                      toast.success(res.message);
                      router.refresh();
                    }
                  })
                }
                className="mt-2 text-xs font-semibold text-rose-600 hover:underline"
              >
                Désactiver le lien
              </button>
            )}
          </li>
        );
      })}
    </ul>
  );
}
