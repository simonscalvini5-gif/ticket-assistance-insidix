import { Clock, CircleCheck, TriangleAlert, Timer } from "lucide-react";
import { formatDuration, nowMs } from "@/lib/format";
import { slaState, type TicketStatus } from "@/lib/tickets/status";
import { cn } from "@/lib/utils";

/** Indique où en est le ticket par rapport à son délai cible. */
export function SlaIndicator({
  ticket,
  className,
}: {
  ticket: { status: TicketStatus; due_at: string | null; resolved_at: string | null; target_minutes: number | null };
  className?: string;
}) {
  const state = slaState(ticket);
  if (state === "none") return null;
  const now = nowMs();
  const due = ticket.due_at ? new Date(ticket.due_at).getTime() : now;
  const map = {
    met: { icon: CircleCheck, text: "Dans les délais", cls: "text-emerald-700 dark:text-emerald-400" },
    missed: { icon: TriangleAlert, text: "Hors délai", cls: "text-rose-700 dark:text-rose-400" },
    overdue: { icon: TriangleAlert, text: `En retard de ${formatDuration((now - due) / 60_000)}`, cls: "text-rose-700 dark:text-rose-400 font-semibold" },
    soon: { icon: Timer, text: `Échéance dans ${formatDuration((due - now) / 60_000)}`, cls: "text-amber-700 dark:text-amber-400 font-semibold" },
    ok: { icon: Clock, text: `Échéance dans ${formatDuration((due - now) / 60_000)}`, cls: "text-subtle" },
  } as const;
  const m = map[state];
  return (
    <span className={cn("inline-flex items-center gap-1.5 text-xs", m.cls, className)}>
      <m.icon className="size-3.5" aria-hidden />
      {m.text}
    </span>
  );
}
