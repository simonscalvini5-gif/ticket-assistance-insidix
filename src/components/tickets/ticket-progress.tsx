import {
  PROGRESS_STEPS,
  STATUS_META,
  progressIndex,
  type TicketStatus,
} from "@/lib/tickets/status";
import { cn } from "@/lib/utils";

/**
 * Avancement d'un ticket en segments (Reçu → Pris en charge → En traitement → Résolu → Clôturé).
 * `compact` : segments + étape courante (listes). Sinon : segments légendés (page du ticket).
 */
export function TicketProgress({
  status,
  compact = false,
  className,
}: {
  status: TicketStatus;
  compact?: boolean;
  className?: string;
}) {
  const index = progressIndex(status);
  const rejected = status === "rejete";
  const done = status === "resolu" || status === "cloture";
  const fill = rejected
    ? STATUS_META.rejete.color
    : done
      ? STATUS_META.resolu.color
      : "var(--primary)";
  const current = rejected
    ? "Rejeté"
    : status === "en_attente_infos"
      ? "En attente d'infos"
      : PROGRESS_STEPS[index]?.label;

  if (compact) {
    return (
      <div
        className={cn("w-full", className)}
        aria-label={`Avancement : ${current}`}
      >
        <div className="flex gap-[3px]">
          {PROGRESS_STEPS.map((s, i) => (
            <span
              key={s.key}
              className="h-[5px] flex-1"
              style={{
                backgroundColor: rejected
                  ? i === 0
                    ? fill
                    : "var(--line)"
                  : i <= index
                    ? fill
                    : "var(--line)",
              }}
            />
          ))}
        </div>
        <p className="mt-1.5 flex items-center justify-between gap-2 font-mono text-[10.5px] uppercase tracking-[0.08em]">
          <span className="truncate text-muted">{current}</span>
          {!rejected && (
            <span className="tabular shrink-0 text-subtle">
              {index + 1}/{PROGRESS_STEPS.length}
            </span>
          )}
        </p>
      </div>
    );
  }

  return (
    <div className={className}>
      <ol
        className="grid grid-cols-5 gap-[3px]"
        aria-label="Avancement du ticket"
      >
        {PROGRESS_STEPS.map((s, i) => {
          const reached = !rejected && i <= index;
          const isCurrent = !rejected && i === index;
          return (
            <li
              key={s.key}
              className="min-w-0"
              aria-current={isCurrent ? "step" : undefined}
            >
              <span
                className="block h-[6px]"
                style={{
                  backgroundColor: reached
                    ? fill
                    : rejected && i === 0
                      ? fill
                      : "var(--line)",
                }}
              />
              <span
                className={cn(
                  "mt-2 block truncate font-mono text-[10.5px] uppercase tracking-[0.08em]",
                  isCurrent
                    ? "font-medium text-fg"
                    : reached
                      ? "text-muted"
                      : "text-subtle/70",
                )}
              >
                <span className="tabular mr-1.5 text-subtle">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <span className="hidden sm:inline">{s.label}</span>
              </span>
            </li>
          );
        })}
      </ol>
      <p className="mt-2 font-mono text-[11px] uppercase tracking-[0.08em] text-fg sm:hidden">
        {rejected
          ? "Rejeté"
          : `Étape ${index + 1}/${PROGRESS_STEPS.length} · ${current}`}
      </p>
    </div>
  );
}
