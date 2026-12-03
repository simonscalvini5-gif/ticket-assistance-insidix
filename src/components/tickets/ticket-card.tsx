import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { CriticalityBadge, StatusBadge } from "@/components/ui/badge";
import { DynamicIcon } from "@/components/ui/dynamic-icon";
import { formatRelative } from "@/lib/format";
import { ticketLocation, type TicketListItem } from "@/lib/tickets/queries";
import { isOpen } from "@/lib/tickets/status";
import { fullName } from "@/lib/utils";
import { SlaIndicator } from "./sla-indicator";
import { TicketProgress } from "./ticket-progress";

/** Ligne de ticket : identifiant, statut, titre, lieu, avancement. */
export function TicketCard({ ticket, showCreator = false }: { ticket: TicketListItem; showCreator?: boolean }) {
  const color = ticket.request_type?.color ?? "#6b7380";
  return (
    <Link href={`/tickets/${ticket.number}`} className="group block">
      <article className="glass relative flex flex-col gap-4 rounded-xl p-4 transition-colors duration-150 group-hover:border-line-strong group-hover:bg-surface-strong sm:flex-row sm:items-center sm:gap-5 sm:px-5">
        <span className="absolute inset-y-0 left-0 w-[3px]" style={{ backgroundColor: ticket.criticality?.color ?? color }} aria-hidden />
        <div className="flex min-w-0 flex-1 gap-4">
          <span className="hidden size-10 shrink-0 place-items-center border border-line bg-sunken text-fg sm:grid">
            <DynamicIcon name={ticket.request_type?.icon} className="size-5" strokeWidth={1.5} />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-[12px] font-medium text-subtle">{ticket.number}</span>
              <StatusBadge status={ticket.status} />
              <CriticalityBadge criticality={ticket.criticality} className="hidden sm:inline-flex" />
              {ticket.archived && <span className="eyebrow">archivé</span>}
            </div>
            <h3 className="mt-1.5 line-clamp-2 text-[15px] font-semibold leading-snug text-fg">{ticket.title}</h3>
            <p className="mt-1 truncate text-[13px] text-subtle">
              {ticketLocation(ticket)} · {formatRelative(ticket.created_at)}
              {showCreator && ticket.created_by_name ? ` · ${ticket.created_by_name}` : ""}
              {ticket.assignee ? ` · suivi par ${fullName(ticket.assignee)}` : ""}
            </p>
            {isOpen(ticket.status) && <SlaIndicator ticket={ticket} className="mt-1.5" />}
          </div>
        </div>
        <div className="flex items-center gap-4 sm:w-56 sm:shrink-0">
          <TicketProgress status={ticket.status} compact className="flex-1" />
          <ChevronRight className="hidden size-4 shrink-0 text-subtle transition-transform group-hover:translate-x-0.5 group-hover:text-fg sm:block" />
        </div>
      </article>
    </Link>
  );
}
