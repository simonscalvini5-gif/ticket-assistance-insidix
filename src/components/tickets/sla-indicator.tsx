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
    met: { icon: CircleCheck, text: "Dans les délais", cls: "text-success" },
    missed: { icon: TriangleAlert, text: "Hors délai", cls: "text-danger" },
    overdue: { icon: TriangleAlert, text: `En retard de ${formatDuration((now - due) / 60_000)}`, cls: "text-danger font-medium" },
    soon: { icon: Timer, text: `Échéance dans ${formatDuration((due - now) / 60_000)}`, cls: "text-warning font-medium" },
    ok: { icon: Clock, text: `Échéance dans ${formatDuration((due - now) / 60_000)}`, cls: "text-subtle" },
  } as const;
  const m = map[state];
  return (
    <span className={cn("inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.06em]", m.cls, className)}>
      <m.icon className="size-3.5" strokeWidth={1.75} aria-hidden />
      {m.text}
    </span>
  );
}
