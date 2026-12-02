import {
  Archive, ArrowRightLeft, CircleCheck, CircleX, Forward, HelpCircle, Paperclip, Pencil, RotateCcw, Sparkles, UserCheck,
} from "lucide-react";
import type { ReactNode } from "react";
import { Avatar } from "@/components/ui/misc";
import { formatDateTime, formatDuration, formatRelative } from "@/lib/format";
import type { Json } from "@/lib/supabase/database.types";
import { STATUS_META, type TicketStatus } from "@/lib/tickets/status";
import { cn } from "@/lib/utils";

export type TimelineEvent = { id: number; type: string; actor_name: string | null; data: Json; created_at: string };
export type TimelineComment = { id: string; author_name: string | null; author_email: string | null; is_external: boolean; body: string; created_at: string };

type Item = { kind: "event"; at: string; event: TimelineEvent } | { kind: "comment"; at: string; comment: TimelineComment };

function d(data: Json): Record<string, unknown> {
  return data && typeof data === "object" && !Array.isArray(data) ? (data as Record<string, unknown>) : {};
}

function statusLabel(s: unknown) {
  return typeof s === "string" && s in STATUS_META ? STATUS_META[s as TicketStatus].label : String(s ?? "");
}

function describe(e: TimelineEvent): { icon: ReactNode; color: string; text: ReactNode; detail?: ReactNode } {
  const data = d(e.data);
  const who = <strong className="font-semibold text-fg">{e.actor_name ?? "Système"}</strong>;
  switch (e.type) {
    case "created":
      return { icon: <Sparkles className="size-4" />, color: "bg-sky-500", text: <>{who} a créé le ticket</> };
    case "status_changed":
      return {
        icon: <ArrowRightLeft className="size-4" />,
        color: "bg-indigo-500",
        text: (
          <>
            {who} a changé le statut : {statusLabel(data.from)} → <strong className="text-fg">{statusLabel(data.to)}</strong>
          </>
        ),
      };
    case "resolved":
      return {
        icon: <CircleCheck className="size-4" />,
        color: "bg-emerald-500",
        text: <>{who} a marqué le ticket résolu</>,
        detail: (
          <ul className="space-y-0.5">
            {data.cause ? <li>Cause : {String(data.cause)}</li> : null}
            {data.action ? <li>Action : {String(data.action)}</li> : null}
            {typeof data.time_spent_minutes === "number" ? <li>Temps passé : {formatDuration(data.time_spent_minutes)}</li> : null}
          </ul>
        ),
      };
    case "rejected":
      return { icon: <CircleX className="size-4" />, color: "bg-rose-500", text: <>{who} a rejeté le ticket</>, detail: data.reason ? <>Motif : {String(data.reason)}</> : undefined };
    case "reopened":
      return { icon: <RotateCcw className="size-4" />, color: "bg-amber-500", text: <>{who} a rouvert le ticket ({statusLabel(data.to)})</> };
    case "assigned":
      return {
        icon: <UserCheck className="size-4" />,
        color: "bg-violet-500",
        text: data.assignee_name ? (
          <>
            {who} a assigné le ticket à <strong className="text-fg">{String(data.assignee_name)}</strong>
          </>
        ) : (
          <>{who} a retiré l&apos;assignation</>
        ),
      };
    case "updated": {
      const fields = Array.isArray(data.fields) ? (data.fields as string[]).join(", ") : "";
      return {
        icon: <Pencil className="size-4" />,
        color: "bg-slate-500",
        text: (
          <>
            {who} a modifié : {fields}
          </>
        ),
        detail: data.criticality_from ? (
          <>
            Criticité : {String(data.criticality_from)} → {String(data.criticality_to)}
          </>
        ) : undefined,
      };
    }
    case "attachment":
      return { icon: <Paperclip className="size-4" />, color: "bg-cyan-600", text: <>{who} a ajouté un fichier : {String(data.file_name ?? "")}</> };
    case "info_requested":
      return {
        icon: <HelpCircle className="size-4" />,
        color: "bg-amber-500",
        text: (
          <>
            {who} a demandé des informations à <strong className="text-fg">{String(data.name || data.email)}</strong>
          </>
        ),
      };
    case "forwarded":
      return {
        icon: <Forward className="size-4" />,
        color: "bg-teal-600",
        text: (
          <>
            {who} a transféré le ticket à <strong className="text-fg">{String(data.name || data.email)}</strong>
          </>
        ),
        detail: data.message ? <>« {String(data.message)} »</> : undefined,
      };
    case "archived":
      return { icon: <Archive className="size-4" />, color: "bg-slate-500", text: <>{who} a {data.archived ? "archivé" : "désarchivé"} le ticket</> };
    default:
      return { icon: <Sparkles className="size-4" />, color: "bg-slate-400", text: <>{who} — {e.type}</> };
  }
}

/** Historique complet : événements et commentaires dans l'ordre chronologique. */
export function Timeline({ events, comments }: { events: TimelineEvent[]; comments: TimelineComment[] }) {
  const items: Item[] = [
    ...events.map((event) => ({ kind: "event" as const, at: event.created_at, event })),
    ...comments.map((comment) => ({ kind: "comment" as const, at: comment.created_at, comment })),
  ].sort((a, b) => new Date(a.at).getTime() - new Date(b.at).getTime());

  return (
    <ol className="relative space-y-5 before:absolute before:inset-y-2 before:left-[17px] before:w-0.5 before:bg-line">
      {items.map((item) => {
        if (item.kind === "comment") {
          const c = item.comment;
          const name = c.author_name ?? c.author_email ?? "—";
          return (
            <li key={`c-${c.id}`} className="relative flex gap-3">
              <Avatar name={name} className={cn("relative z-10 ring-4 ring-bg", c.is_external && "bg-none bg-amber-500")} />
              <div className={cn("min-w-0 flex-1 rounded-2xl rounded-tl-md px-4 py-3", c.is_external ? "bg-amber-500/10 ring-1 ring-amber-500/30" : "bg-surface-strong ring-1 ring-line")}>
                <p className="flex flex-wrap items-baseline gap-x-2 text-sm">
                  <strong className="font-semibold text-fg">{name}</strong>
                  {c.is_external && <span className="rounded-full bg-amber-500/20 px-2 py-0.5 text-[11px] font-bold text-amber-800 dark:text-amber-300">Réponse externe</span>}
                  <time className="text-xs text-subtle" dateTime={c.created_at} title={formatDateTime(c.created_at)}>
                    {formatRelative(c.created_at)}
                  </time>
                </p>
                <p className="mt-1 whitespace-pre-line break-words text-[15px] leading-relaxed text-fg">{c.body}</p>
              </div>
            </li>
          );
        }
        const e = item.event;
        const info = describe(e);
        return (
          <li key={`e-${e.id}`} className="relative flex gap-3">
            <span className={cn("relative z-10 grid size-9 shrink-0 place-items-center rounded-full text-white ring-4 ring-bg", info.color)}>{info.icon}</span>
            <div className="min-w-0 flex-1 pt-1.5">
              <p className="text-sm text-muted">
                {info.text}
                <time className="ml-2 text-xs text-subtle" dateTime={e.created_at} title={formatDateTime(e.created_at)}>
                  {formatDateTime(e.created_at)}
                </time>
              </p>
              {info.detail && <div className="mt-1.5 rounded-xl bg-sunken px-3 py-2 text-sm text-muted">{info.detail}</div>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
