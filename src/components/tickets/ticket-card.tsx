import Link from "next/link";
import { CriticalityBadge, StatusBadge } from "@/components/ui/badge";
import { DynamicIcon } from "@/components/ui/dynamic-icon";
import { TiltCard } from "@/components/ui/tilt-card";
import { formatRelative } from "@/lib/format";
import { ticketLocation, type TicketListItem } from "@/lib/tickets/queries";
import { isOpen } from "@/lib/tickets/status";
import { fullName } from "@/lib/utils";
import { SlaIndicator } from "./sla-indicator";

/** Carte de ticket cliquable avec effet de profondeur. */
export function TicketCard({ ticket, showCreator = false }: { ticket: TicketListItem; showCreator?: boolean }) {
  const color = ticket.request_type?.color ?? "#64748b";
  return (
    <Link href={`/tickets/${ticket.number}`} className="block rounded-3xl">
      <TiltCard intensity={5} depth={18}>
        <article className="glass group relative flex h-full gap-4 overflow-hidden rounded-3xl p-4 sm:p-5">
          <span className="absolute inset-y-0 left-0 w-1.5" style={{ backgroundColor: ticket.criticality?.color ?? color }} aria-hidden />
          <div
            className="grid size-12 shrink-0 place-items-center rounded-2xl text-white shadow-lg"
            style={{ background: `linear-gradient(135deg, color-mix(in oklab, ${color} 80%, white), ${color})` }}
          >
            <DynamicIcon name={ticket.request_type?.icon} className="size-6" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs font-semibold text-subtle">{ticket.number}</span>
              <StatusBadge status={ticket.status} />
              {ticket.archived && <span className="text-xs text-subtle">· archivé</span>}
            </div>
            <h3 className="mt-1.5 line-clamp-2 text-[15px] font-semibold leading-snug text-fg group-hover:text-brand">{ticket.title}</h3>
            <p className="mt-1 truncate text-sm text-subtle">
              {ticketLocation(ticket)} · {formatRelative(ticket.created_at)}
              {showCreator && ticket.created_by_name ? ` · ${ticket.created_by_name}` : ""}
            </p>
            <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1.5">
              <CriticalityBadge criticality={ticket.criticality} />
              {isOpen(ticket.status) && <SlaIndicator ticket={ticket} />}
              {ticket.assignee && <span className="text-xs text-subtle">Suivi par {fullName(ticket.assignee)}</span>}
            </div>
          </div>
        </article>
      </TiltCard>
    </Link>
  );
}
