"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { toast } from "sonner";
import { assignTicket } from "@/app/(app)/tickets/[numero]/actions";
import { cn } from "@/lib/utils";

/** Assignation directe depuis la liste. */
export function AssigneeSelect({ ticketId, value, options, disabled }: { ticketId: string; value: string | null; options: { id: string; label: string }[]; disabled?: boolean }) {
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <select
      value={value ?? ""}
      disabled={disabled || pending}
      aria-label="Personne en charge"
      onClick={(e) => e.stopPropagation()}
      onChange={(e) =>
        start(async () => {
          const res = await assignTicket(ticketId, e.target.value || null);
          if (!res.ok) toast.error(res.error);
          else {
            toast.success(res.message);
            router.refresh();
          }
        })
      }
      className={cn(
        "h-9 w-full max-w-44 rounded-sm border border-line bg-surface px-2 text-[13px] text-fg hover:border-line-strong focus:border-brand focus:outline-none",
        !value && "text-subtle",
        pending && "opacity-60",
      )}
    >
      <option value="">— Non assigné —</option>
      {options.map((o) => (
        <option key={o.id} value={o.id}>
          {o.label}
        </option>
      ))}
    </select>
  );
}
