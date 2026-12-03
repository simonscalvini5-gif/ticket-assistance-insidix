import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { ArrowLeft, CalendarClock, Factory, Gauge, History, MapPin, Paperclip, ShieldCheck, TriangleAlert } from "lucide-react";
import { Attachments, type AttachmentView } from "@/components/tickets/detail/attachments";
import { CommentForm } from "@/components/tickets/detail/comment-form";
import { InfoRequestList } from "@/components/tickets/detail/info-requests";
import { TicketActions } from "@/components/tickets/detail/ticket-actions";
import { Timeline } from "@/components/tickets/detail/timeline";
import { SlaIndicator } from "@/components/tickets/sla-indicator";
import { TicketProgress } from "@/components/tickets/ticket-progress";
import { CriticalityBadge, StatusBadge, Swatch, TypeBadge } from "@/components/ui/badge";
import { Card, CardBody, CardHeader, CardTitle } from "@/components/ui/card";
import { can, requireUser } from "@/lib/auth";
import { formatDateTime, formatDuration, formatNumber, minutesBetween, nowMs } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { fieldOptions } from "@/lib/tickets/form";
import { getTicketByNumber, ticketLocation } from "@/lib/tickets/queries";
import { FREQUENCY_LABELS, GAIN_LABELS, isOpen } from "@/lib/tickets/status";
import { cn, fullName } from "@/lib/utils";

type Params = { params: Promise<{ numero: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { numero } = await params;
  return { title: decodeURIComponent(numero) };
}

export default async function TicketPage({ params }: Params) {
  const { numero } = await params;
  const user = await requireUser();
  const supabase = await createClient();
  const { data: ticket } = await getTicketByNumber(supabase, decodeURIComponent(numero));
  if (!ticket) notFound();

  const perms = {
    edit: can(user, "edit_ticket"),
    assign: can(user, "assign_ticket"),
    close: can(user, "close_ticket"),
    delete: can(user, "delete_ticket"),
    indicators: can(user, "manage_indicators"),
  };
  const isStaff = perms.edit || perms.assign || perms.close;

  const [events, comments, attachments, requests, causes, assignees, contacts, customFields, lists] = await Promise.all([
    supabase.from("ticket_events").select("id, type, actor_name, data, created_at").eq("ticket_id", ticket.id).order("created_at"),
    supabase.from("ticket_comments").select("id, author_name, author_email, is_external, body, created_at").eq("ticket_id", ticket.id).order("created_at"),
    supabase.from("ticket_attachments").select("id, storage_path, file_name, mime_type, size_bytes, uploaded_by, uploaded_by_name, created_at").eq("ticket_id", ticket.id).order("created_at"),
    perms.edit
      ? supabase.from("info_requests").select("id, recipient_email, recipient_name, created_at, expires_at, answered_at, use_count, max_uses, revoked, requested_by_name").eq("ticket_id", ticket.id).order("created_at", { ascending: false })
      : Promise.resolve({ data: [] }),
    perms.edit ? supabase.from("resolution_causes").select("id, label").eq("hidden", false).order("position") : Promise.resolve({ data: [] }),
    perms.assign ? supabase.from("profiles").select("id, first_name, last_name, email").in("role", ["methode", "admin"]).eq("active", true).order("last_name") : Promise.resolve({ data: [] }),
    perms.edit ? supabase.from("contacts").select("id, name, email, organization, category").order("name") : Promise.resolve({ data: [] }),
    supabase.from("form_fields").select("key, label, type, options").eq("is_system", false),
    perms.edit
      ? Promise.all([
          supabase.from("request_types").select("id, label, icon, color").order("position"),
          supabase.from("criticality_levels").select("id, label, emoji, color").order("position"),
          supabase.from("workshops").select("id, name").eq("hidden", false).order("position"),
          supabase.from("workstations").select("id, name, workshop_id").eq("hidden", false).order("position"),
          supabase.from("machines").select("id, name, workstation_id").eq("hidden", false).order("position"),
        ])
      : Promise.resolve(null),
  ]);

  // Liens signés (1 h) pour afficher les photos
  const files = attachments.data ?? [];
  const signed = files.length
    ? (await supabase.storage.from("ticket-attachments").createSignedUrls(files.map((f) => f.storage_path), 3600)).data ?? []
    : [];
  const attachmentViews: AttachmentView[] = files.map((f) => ({
    id: f.id,
    file_name: f.file_name,
    mime_type: f.mime_type,
    size_bytes: f.size_bytes,
    url: signed.find((s) => s.path === f.storage_path)?.signedUrl ?? null,
    uploaded_by_name: f.uploaded_by_name,
    created_at: f.created_at,
    canDelete: f.uploaded_by === user.id || perms.edit,
  }));

  const isSuggestion = ticket.request_type?.is_suggestion ?? false;
  const custom = (ticket.custom_fields ?? {}) as Record<string, unknown>;
  const customRows = (customFields.data ?? [])
    .filter((f) => custom[f.key] != null && custom[f.key] !== "")
    .map((f) => {
      const v = custom[f.key];
      let text = String(v);
      if (f.type === "boolean") text = v ? "Oui" : "Non";
      if (f.type === "date") text = formatDateTime(String(v));
      if (f.type === "list") text = fieldOptions(f).find((o) => o.value === v)?.label ?? text;
      return { label: f.label, value: text };
    });

  const infoTemplate = [
    "Bonjour,",
    "",
    `Nous traitons le ticket ${ticket.number} « ${ticket.title} » (${ticket.criticality?.label ?? ""}, ${ticketLocation(ticket)}).`,
    ticket.description ? `Constat : ${ticket.description.slice(0, 400)}` : "",
    "",
    "Pourriez-vous nous indiquer :",
    "- ",
    "",
    "Merci d'avance pour votre retour.",
  ]
    .filter((l, i, arr) => !(l === "" && arr[i - 1] === ""))
    .join("\n");

  const takeDelay = minutesBetween(ticket.created_at, ticket.taken_at);
  const resolveDelay = minutesBetween(ticket.created_at, ticket.resolved_at);

  return (
    <div className="space-y-6">
      <Link
        href={can(user, "view_all_tickets") ? "/methode" : "/accueil"}
        className="eyebrow inline-flex items-center gap-2 transition-colors hover:text-fg"
      >
        <ArrowLeft className="size-3.5" /> {can(user, "view_all_tickets") ? "Tous les tickets" : "Mes tickets"}
      </Link>

      {/* En-tête */}
      <header className="glass-strong relative overflow-hidden rounded-xl">
        <span className="absolute inset-y-0 left-0 w-[3px]" style={{ backgroundColor: ticket.criticality?.color ?? "var(--primary)" }} aria-hidden />
        <div className="flex flex-col gap-5 p-5 sm:p-7 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="tabular inline-flex h-8 items-center border border-line-strong bg-sunken px-2.5 font-mono text-[13px] font-medium text-fg">
                {ticket.number}
              </span>
              <StatusBadge status={ticket.status} size="lg" />
              <CriticalityBadge criticality={ticket.criticality} size="lg" />
              <TypeBadge type={ticket.request_type} className="h-8 px-3 text-[13px]" />
              {ticket.archived && <span className="eyebrow ml-1">Archivé</span>}
            </div>
            <h1 className="mt-4 text-[24px] font-semibold leading-tight tracking-[-0.02em] text-fg sm:text-[30px]">{ticket.title}</h1>
            <p className="mt-2 text-[13.5px] text-muted">
              Créé par <span className="font-medium text-fg">{ticket.created_by_name ?? "—"}</span> le {formatDateTime(ticket.created_at)}
              {ticket.assignee && (
                <>
                  {" "}
                  · suivi par <span className="font-medium text-fg">{fullName(ticket.assignee)}</span>
                </>
              )}
            </p>
            {isOpen(ticket.status) && <SlaIndicator ticket={ticket} className="mt-3" />}
          </div>
          {ticket.production_stopped && isOpen(ticket.status) && (
            <div className="flex shrink-0 items-center gap-2.5 border border-danger bg-danger/10 px-4 py-2.5 font-mono text-[12px] font-medium uppercase tracking-[0.1em] text-danger">
              <Swatch color="var(--danger)" pulse /> Production arrêtée
            </div>
          )}
        </div>
        <div className="border-t border-line bg-sunken/50 px-5 py-4 sm:px-7">
          <TicketProgress status={ticket.status} />
        </div>
      </header>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div className="min-w-0 space-y-6">
          {/* Description */}
          <Card>
            <CardHeader>
              <CardTitle>{isSuggestion ? "Suggestion" : "Description"}</CardTitle>
            </CardHeader>
            <CardBody className="space-y-5">
              {isSuggestion ? (
                <>
                  <TextBlock label="Situation actuelle" value={ticket.suggestion_current} />
                  <TextBlock label="Amélioration proposée" value={ticket.suggestion_proposal} />
                  {ticket.suggestion_gains.length > 0 && (
                    <div>
                      <p className="eyebrow mb-2">Gain attendu</p>
                      <div className="flex flex-wrap gap-2">
                        {ticket.suggestion_gains.map((g) => (
                          <span key={g} className="inline-flex h-7 items-center gap-2 border border-line-strong px-2.5 text-[13px] font-medium text-fg">
                            <Swatch color="var(--success)" />
                            {GAIN_LABELS[g] ?? g}
                          </span>
                        ))}
                      </div>
                      {ticket.suggestion_gain_details && <p className="mt-2 text-[15px] text-fg">{ticket.suggestion_gain_details}</p>}
                    </div>
                  )}
                </>
              ) : (
                <>
                  <TextBlock label="Que se passe-t-il ?" value={ticket.description} />
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Info label="Depuis quand ?" value={ticket.started_at ? formatDateTime(ticket.started_at) : null} />
                    <Info label="Fréquence" value={ticket.frequency ? FREQUENCY_LABELS[ticket.frequency] : null} />
                  </div>
                  <TextBlock label="Déjà essayé" value={ticket.attempted_actions} />
                </>
              )}
              {customRows.length > 0 && (
                <div className="grid gap-4 border-t border-line pt-4 sm:grid-cols-2">
                  {customRows.map((r) => (
                    <Info key={r.label} label={r.label} value={r.value} />
                  ))}
                </div>
              )}
            </CardBody>
          </Card>

          {/* Pièces jointes */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Paperclip className="size-3.5" /> Photos et pièces jointes
                <span className="tabular text-subtle">{String(attachmentViews.length).padStart(2, "0")}</span>
              </CardTitle>
            </CardHeader>
            <CardBody>
              <Attachments ticketId={ticket.id} items={attachmentViews} canAdd />
            </CardBody>
          </Card>

          {/* Historique */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <History className="size-3.5" /> Historique et commentaires
              </CardTitle>
            </CardHeader>
            <CardBody className="space-y-6">
              <Timeline events={events.data ?? []} comments={comments.data ?? []} />
              <div className="border-t border-line pt-5">
                <CommentForm ticketId={ticket.id} />
              </div>
            </CardBody>
          </Card>
        </div>

        <aside className="space-y-6">
          {isStaff && (
            <Card strong>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <ShieldCheck className="size-3.5" /> Traitement
                </CardTitle>
              </CardHeader>
              <CardBody>
                <TicketActions
                  ticket={{
                    id: ticket.id,
                    number: ticket.number,
                    title: ticket.title,
                    status: ticket.status,
                    assigned_to: ticket.assigned_to,
                    request_type_id: ticket.request_type_id,
                    criticality_id: ticket.criticality_id,
                    workshop_id: ticket.workshop_id,
                    workstation_id: ticket.workstation_id,
                    machine_id: ticket.machine_id,
                    part_reference: ticket.part_reference,
                    description: ticket.description,
                    production_stopped: ticket.production_stopped,
                    downtime_minutes: ticket.downtime_minutes,
                    parts_impacted: ticket.parts_impacted,
                    parts_scrapped: ticket.parts_scrapped,
                    people_impacted: ticket.people_impacted,
                  }}
                  currentUserId={user.id}
                  perms={perms}
                  assignees={(assignees.data ?? []).map((a) => ({ id: a.id, name: fullName(a) }))}
                  causes={causes.data ?? []}
                  contacts={contacts.data ?? []}
                  infoTemplate={infoTemplate}
                  lists={{
                    types: lists?.[0].data ?? [],
                    criticalities: lists?.[1].data ?? [],
                    workshops: lists?.[2].data ?? [],
                    workstations: lists?.[3].data ?? [],
                    machines: lists?.[4].data ?? [],
                  }}
                />
              </CardBody>
            </Card>
          )}

          <SideCard icon={<MapPin className="size-3.5" />} title="Localisation">
            <Info label="Atelier › poste › machine" value={ticketLocation(ticket)} />
            <Info label="Version" value={ticket.version?.label} />
            <Info label="Référence pièce / OF" value={ticket.part_reference} />
            <Info label="Service demandeur" value={ticket.service?.label} />
          </SideCard>

          {!isSuggestion && (
            <SideCard icon={<Factory className="size-3.5" />} title="Impact">
              <div className="grid grid-cols-2 gap-px border border-line bg-line [&>*:last-child:nth-child(odd)]:col-span-2">
                <Stat label="Production arrêtée" value={ticket.production_stopped ? "Oui" : "Non"} danger={ticket.production_stopped} />
                <Stat label="Temps d'arrêt" value={ticket.downtime_minutes ? formatDuration(ticket.downtime_minutes) : "0"} />
                <Stat label="Pièces impactées" value={formatNumber(ticket.parts_impacted ?? 0)} />
                <Stat label="Pièces rebutées" value={formatNumber(ticket.parts_scrapped ?? 0)} />
                <Stat label="Personnes impactées" value={formatNumber(ticket.people_impacted ?? 0)} />
              </div>
            </SideCard>
          )}

          <SideCard icon={<CalendarClock className="size-3.5" />} title="Délais">
            <Info label="Délai cible" value={formatDuration(ticket.target_minutes)} />
            <Info label="Échéance" value={formatDateTime(ticket.due_at)} />
            <Info label="Prise en charge" value={ticket.taken_at ? `${formatDateTime(ticket.taken_at)} (${formatDuration(takeDelay)})` : "En attente"} />
            {ticket.resolved_at && <Info label="Résolution" value={`${formatDateTime(ticket.resolved_at)} (${formatDuration(resolveDelay)})`} />}
            {ticket.closed_at && <Info label={ticket.status === "rejete" ? "Rejet" : "Clôture"} value={formatDateTime(ticket.closed_at)} />}
          </SideCard>

          {(ticket.resolution_action || ticket.cause) && (
            <SideCard icon={<Gauge className="size-3.5" />} title="Résolution" tone="success">
              <Info label="Cause identifiée" value={ticket.cause?.label} />
              <Info label="Action réalisée" value={ticket.resolution_action} />
              <Info label="Temps passé" value={ticket.time_spent_minutes != null ? formatDuration(ticket.time_spent_minutes) : null} />
            </SideCard>
          )}

          {ticket.status === "rejete" && ticket.rejection_reason && (
            <SideCard icon={<TriangleAlert className="size-3.5" />} title="Motif du rejet" tone="danger">
              <p className="whitespace-pre-line text-[15px] text-fg">{ticket.rejection_reason}</p>
            </SideCard>
          )}

          {perms.edit && (requests.data ?? []).length > 0 && (
            <SideCard icon={<History className="size-3.5" />} title="Demandes d'informations">
              <InfoRequestList items={(requests.data ?? []).map((r) => ({ ...r, expired: new Date(r.expires_at).getTime() < nowMs() }))} />
            </SideCard>
          )}
        </aside>
      </div>
    </div>
  );
}

function TextBlock({ label, value }: { label: string; value: string | null | undefined }) {
  if (!value) return null;
  return (
    <div>
      <p className="eyebrow mb-1.5">{label}</p>
      <p className="whitespace-pre-line break-words text-[15px] leading-relaxed text-fg">{value}</p>
    </div>
  );
}

function Info({ label, value }: { label: string; value: string | null | undefined }) {
  return (
    <div>
      <p className="text-[12px] text-subtle">{label}</p>
      <p className="mt-0.5 whitespace-pre-line break-words text-[14.5px] font-medium text-fg">{value || "—"}</p>
    </div>
  );
}

function Stat({ label, value, danger }: { label: string; value: string; danger?: boolean }) {
  return (
    <div className={cn("bg-surface p-3", danger && "bg-[color-mix(in_oklab,var(--danger)_8%,var(--surface))]")}>
      <p className="text-[11.5px] text-subtle">{label}</p>
      <p className={cn("tabular mt-1 font-mono text-[17px] font-medium", danger ? "text-danger" : "text-fg")}>{value}</p>
    </div>
  );
}

function SideCard({ icon, title, children, tone }: { icon: ReactNode; title: string; children: ReactNode; tone?: "success" | "danger" }) {
  return (
    <Card className={cn(tone && "border-l-2", tone === "success" && "border-l-success", tone === "danger" && "border-l-danger")}>
      <CardHeader>
        <CardTitle className={cn("flex items-center gap-2", tone === "success" && "text-success", tone === "danger" && "text-danger")}>
          {icon} {title}
        </CardTitle>
      </CardHeader>
      <CardBody className="space-y-3.5">{children}</CardBody>
    </Card>
  );
}
