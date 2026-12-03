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
      <article className="glass lift relative flex flex-col gap-4 overflow-hidden rounded-2xl p-4 pl-5 sm:flex-row sm:items-center sm:gap-5 sm:px-6 sm:py-5">
        <span className="absolute inset-y-0 left-0 w-1" style={{ backgroundColor: ticket.criticality?.color ?? color }} aria-hidden />
        <div className="flex min-w-0 flex-1 gap-4">
          <span className="hidden size-12 shrink-0 place-items-center rounded-xl bg-[linear-gradient(135deg,color-mix(in_oklab,var(--primary)_9%,transparent),color-mix(in_oklab,var(--brand-sky)_17%,transparent))] text-brand transition-colors group-hover:bg-[linear-gradient(135deg,var(--brand-sky),var(--primary))] group-hover:text-white sm:grid">
            <DynamicIcon name={ticket.request_type?.icon} className="size-[22px]" strokeWidth={1.6} />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-[13px] font-semibold text-subtle">{ticket.number}</span>
              <StatusBadge status={ticket.status} />
              <CriticalityBadge criticality={ticket.criticality} className="hidden sm:inline-flex" />
              {ticket.archived && <span className="eyebrow">archivé</span>}
            </div>
            <h3 className="mt-2 line-clamp-2 font-head text-[18px] font-semibold leading-snug text-fg transition-colors group-hover:text-brand">{ticket.title}</h3>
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
          <span className="hidden size-9 shrink-0 place-items-center rounded-full bg-sunken text-subtle transition-all group-hover:translate-x-1 group-hover:bg-primary group-hover:text-white sm:grid">
            <ChevronRight className="size-4" />
          </span>
        </div>
      </article>
    </Link>
  );
}
