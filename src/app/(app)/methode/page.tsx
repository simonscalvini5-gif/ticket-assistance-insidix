import { TicketsTabs } from "@/components/tickets/tickets-tabs";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense, type CSSProperties } from "react";
import { ChevronLeft, ChevronRight, Clock, FileSpreadsheet, Flame, Hourglass, Inbox, Sparkles } from "lucide-react";
import { AssigneeSelect } from "@/components/methode/assignee-select";
import { FiltersBar } from "@/components/methode/filters-bar";
import { SlaIndicator } from "@/components/tickets/sla-indicator";
import { TicketCard } from "@/components/tickets/ticket-card";
import { CriticalityBadge, StatusBadge } from "@/components/ui/badge";
import { buttonClasses } from "@/components/ui/button";
import { DynamicIcon } from "@/components/ui/dynamic-icon";
import { EmptyState, PageHeader } from "@/components/ui/misc";
import { can, requirePermission } from "@/lib/auth";
import { formatDate, formatRelative } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { applyFilters, PAGE_SIZE, parseFilters, withParams } from "@/lib/tickets/filters";
import { TICKET_LIST_SELECT, ticketLocation } from "@/lib/tickets/queries";
import { isOpen, OPEN_STATUSES } from "@/lib/tickets/status";
import { cn, fullName } from "@/lib/utils";

export const metadata: Metadata = { title: "Bureau Méthode" };

type SP = Promise<Record<string, string | string[] | undefined>>;

export default async function MethodePage({ searchParams }: { searchParams: SP }) {
  const [user, params] = await Promise.all([requirePermission("view_all_tickets"), searchParams]);
  const f = parseFilters(params);
  const supabase = await createClient();

  let query = supabase.from("tickets").select(TICKET_LIST_SELECT, { count: "exact" });
  query = applyFilters(query, f, user.id);
  if (f.sort === "ancien") query = query.order("created_at", { ascending: true });
  else if (f.sort === "echeance") query = query.order("due_at", { ascending: true, nullsFirst: false });
  else if (f.sort === "criticite") query = query.order("criticality(position)", { ascending: true }).order("created_at", { ascending: false });
  else query = query.order("created_at", { ascending: false });
  query = query.range((f.page - 1) * PAGE_SIZE, f.page * PAGE_SIZE - 1);

  const nowIso = new Date().toISOString();
  const [result, crits, types, workshops, stations, machines, assignees, cNew, cLate, cWaiting] = await Promise.all([
    query,
    supabase.from("criticality_levels").select("id, label, position").order("position"),
    supabase.from("request_types").select("id, label").order("position"),
    supabase.from("workshops").select("id, name").order("position"),
    supabase.from("workstations").select("id, name, workshop_id").order("position"),
    supabase.from("machines").select("id, name, workstation_id").order("position"),
    supabase.from("profiles").select("id, first_name, last_name, email").in("role", ["methode", "admin"]).eq("active", true).order("last_name"),
    supabase.from("tickets").select("id", { count: "exact", head: true }).eq("status", "nouveau").eq("archived", false),
    supabase.from("tickets").select("id", { count: "exact", head: true }).in("status", OPEN_STATUSES).lt("due_at", nowIso).eq("archived", false),
    supabase.from("tickets").select("id", { count: "exact", head: true }).eq("status", "en_attente_infos").eq("archived", false),
  ]);
  const topCrit = crits.data?.[0];
  const cCritical = topCrit
    ? await supabase.from("tickets").select("id", { count: "exact", head: true }).in("status", OPEN_STATUSES).eq("criticality_id", topCrit.id).eq("archived", false)
    : { count: 0 };

  const tickets = result.data ?? [];
  const total = result.count ?? 0;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const assigneeOptions = (assignees.data ?? []).map((a) => ({ id: a.id, label: fullName(a) }));
  const canAssign = can(user, "assign_ticket");

  const quick = [
    { label: "Nouveaux", value: cNew.count ?? 0, color: "#2f63d1", icon: Sparkles, href: "?statut=nouveau" },
    { label: `${topCrit?.label ?? "Critiques"} en cours`, value: cCritical.count ?? 0, color: "#c8352a", icon: Flame, href: topCrit ? `?crit=${topCrit.id}` : "?" },
    { label: "En retard", value: cLate.count ?? 0, color: "#d0662a", icon: Clock, href: "?retard=1" },
    { label: "En attente d'infos", value: cWaiting.count ?? 0, color: "#c98a04", icon: Hourglass, href: "?statut=en_attente_infos" },
  ];

  return (
    <div>
      <PageHeader
        eyebrow="Bureau Méthode · Tickets"
        title="Tous les tickets"
        description="Filtrez, recherchez et assignez les tickets de l'atelier."
        actions={
          can(user, "export_data") && (
            <a href={`/api/export/tickets${withParams(params, { page: null })}`} className={buttonClasses("secondary", "md")}>
              <FileSpreadsheet className="size-4" /> Exporter (Excel)
            </a>
          )
        }
      >
        <TicketsTabs user={user} />
      </PageHeader>

      <div className="mb-8 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4 lg:gap-5">
        {quick.map((k, i) => (
          <Link
            key={k.label}
            href={`/methode${k.href}`}
            className="glass lift shine animate-rise group relative flex items-center gap-4 overflow-hidden rounded-2xl p-4 sm:p-5"
            style={{ "--i": i } as CSSProperties}
          >
            <span
              className="grid size-12 shrink-0 place-items-center rounded-xl transition-transform duration-300 group-hover:scale-110"
              style={{ backgroundColor: `color-mix(in oklab, ${k.color} ${k.value ? 14 : 7}%, transparent)`, color: k.value ? k.color : "var(--subtle)" }}
            >
              <k.icon className="size-[22px]" strokeWidth={1.75} />
            </span>
            <span className="min-w-0">
              <span className={cn("tabular block font-head text-[34px] font-bold leading-none", k.value ? "text-fg" : "text-subtle")}>{k.value}</span>
              <span className="mt-1 block truncate text-[13px] font-medium text-subtle">{k.label}</span>
            </span>
            {k.value > 0 && <span className="absolute inset-x-0 bottom-0 h-[3px]" style={{ backgroundColor: k.color }} aria-hidden />}
          </Link>
        ))}
      </div>

      <Suspense>
        <FiltersBar
          statuses={f.statuses}
          lists={{
            criticalities: (crits.data ?? []).map((c) => ({ id: c.id, label: c.label })),
            types: (types.data ?? []).map((t) => ({ id: t.id, label: t.label })),
            workshops: (workshops.data ?? []).map((w) => ({ id: w.id, label: w.name })),
            workstations: (stations.data ?? []).map((s) => ({ id: s.id, label: s.name, workshop_id: s.workshop_id })),
            machines: (machines.data ?? []).map((m) => ({ id: m.id, label: m.name, workstation_id: m.workstation_id })),
            assignees: assigneeOptions,
          }}
        />
      </Suspense>

      <p className="eyebrow mb-3 pl-1">
        {total} ticket{total > 1 ? "s" : ""}
        {pages > 1 && ` · page ${f.page} sur ${pages}`}
      </p>

      {tickets.length === 0 ? (
        <EmptyState icon={<Inbox className="size-8" />} title="Aucun ticket ne correspond" description="Modifiez les filtres ou la recherche." />
      ) : (
        <>
          {/* Tableau (ordinateur) */}
          <div className="glass hidden overflow-hidden rounded-2xl xl:block">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-line bg-sunken font-head text-[12px] font-semibold uppercase tracking-[0.08em] text-subtle">
                  <th className="px-5 py-3">Ticket</th>
                  <th className="px-3 py-3">Criticité</th>
                  <th className="px-3 py-3">Statut</th>
                  <th className="px-3 py-3">Créé</th>
                  <th className="px-3 py-3">Délai</th>
                  <th className="px-3 py-3">En charge</th>
                </tr>
              </thead>
              <tbody>
                {tickets.map((t) => (
                  <tr key={t.id} className="group border-b border-line transition-colors last:border-0 hover:bg-primary/[0.035]">
                    <td className="relative max-w-md px-5 py-3">
                      <span className="absolute inset-y-0 left-0 w-1" style={{ backgroundColor: t.criticality?.color ?? "transparent" }} aria-hidden />
                      <Link href={`/tickets/${t.number}`} className="flex items-center gap-3">
                        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/[0.07] text-brand transition-colors group-hover:bg-primary group-hover:text-white" title={t.request_type?.label}>
                          <DynamicIcon name={t.request_type?.icon} className="size-[18px]" strokeWidth={1.75} />
                        </span>
                        <span className="min-w-0">
                          <span className="block font-mono text-[12.5px] font-semibold text-subtle">{t.number}</span>
                          <span className="block truncate font-head text-[16px] font-semibold text-fg group-hover:text-brand">{t.title}</span>
                          <span className="block truncate text-[12px] text-subtle">{ticketLocation(t)}</span>
                        </span>
                      </Link>
                    </td>
                    <td className="px-3 py-3">
                      <CriticalityBadge criticality={t.criticality} />
                      {t.production_stopped && isOpen(t.status) && <span className="mt-1.5 block font-mono text-[10px] uppercase tracking-[0.1em] text-danger">Prod. arrêtée</span>}
                    </td>
                    <td className="px-3 py-3">
                      <StatusBadge status={t.status} />
                    </td>
                    <td className="px-3 py-3 text-[12px] text-muted">
                      <span className="block font-medium text-fg" title={formatDate(t.created_at, "d MMM yyyy HH:mm")}>
                        {formatRelative(t.created_at)}
                      </span>
                      {t.created_by_name}
                    </td>
                    <td className="px-3 py-3">{isOpen(t.status) ? <SlaIndicator ticket={t} /> : <SlaIndicator ticket={t} className="opacity-80" />}</td>
                    <td className="px-3 py-3">
                      {canAssign ? <AssigneeSelect ticketId={t.id} value={t.assigned_to} options={assigneeOptions} /> : <span className="text-sm">{t.assignee ? fullName(t.assignee) : "—"}</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Cartes (tablette / smartphone) */}
          <div className="space-y-3 xl:hidden">
            {tickets.map((t) => (
              <TicketCard key={t.id} ticket={t} showCreator />
            ))}
          </div>
        </>
      )}

      {pages > 1 && (
        <nav className="mt-6 flex items-center justify-center gap-3" aria-label="Pagination">
          <Link
            href={`/methode${withParams(params, { page: String(f.page - 1) })}`}
            aria-disabled={f.page <= 1}
            className={cn(buttonClasses("secondary", "md"), f.page <= 1 && "pointer-events-none opacity-40")}
          >
            <ChevronLeft className="size-4" /> Précédent
          </Link>
          <span className="tabular font-mono text-[12px] text-muted">
            {f.page} / {pages}
          </span>
          <Link
            href={`/methode${withParams(params, { page: String(f.page + 1) })}`}
            aria-disabled={f.page >= pages}
            className={cn(buttonClasses("secondary", "md"), f.page >= pages && "pointer-events-none opacity-40")}
          >
            Suivant <ChevronRight className="size-4" />
          </Link>
        </nav>
      )}
    </div>
  );
}
