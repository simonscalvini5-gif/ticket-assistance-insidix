import { TicketsTabs } from "@/components/tickets/tickets-tabs";
import type { Metadata } from "next";
import Link from "next/link";
import { BarChart3 } from "lucide-react";
import { ImportPanel } from "@/components/indicators/import-panel";
import { RegisterEditor, type RegisterColumn, type RegisterField, type RegisterRow } from "@/components/indicators/register-editor";
import { buttonClasses } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/misc";
import { can, requirePermission } from "@/lib/auth";
import { docStatus, localDate, processingDays } from "@/lib/indicators/compute";
import { getIndicatorSettings, todayParis } from "@/lib/indicators/load";
import { formatDate } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { cn, isUuid } from "@/lib/utils";

export const metadata: Metadata = { title: "Saisie des indicateurs" };

const TABS = [
  { key: "delai", label: "Délai", hint: "Documents attendus" },
  { key: "qualite", label: "Qualité", hint: "Contrôles" },
  { key: "reactivite", label: "Réactivité", hint: "Demandes" },
  { key: "nc", label: "Non-conformités", hint: "Journal des NC" },
  { key: "import", label: "Import / export", hint: "Classeur Excel" },
] as const;

const d = (s: string | null) => (s ? formatDate(`${s}T12:00:00`, "dd/MM/yyyy") : "");

export default async function IndicatorsDataPage({ searchParams }: { searchParams: Promise<{ onglet?: string; depuis?: string }> }) {
  const [user, params] = await Promise.all([requirePermission("view_dashboard"), searchParams]);
  const tab = TABS.find((t) => t.key === params.onglet)?.key ?? "delai";
  const canEdit = can(user, "manage_indicators");
  const supabase = await createClient();
  const settings = await getIndicatorSettings(supabase);
  const today = todayParis();

  const [machinesRes, refsRes, docs, controls, requests, ncs, ticketCount] = await Promise.all([
    supabase.from("machines").select("id, name, hidden").order("position"),
    supabase.from("ref_items").select("id, list, label, hidden").order("position"),
    tab === "delai" ? supabase.from("method_documents").select("*").order("planned_date", { ascending: false }) : Promise.resolve({ data: [] }),
    tab === "qualite" ? supabase.from("quality_controls").select("*").order("control_date", { ascending: false, nullsFirst: false }) : Promise.resolve({ data: [] }),
    tab === "reactivite" ? supabase.from("method_requests").select("*").order("requested_on", { ascending: false }) : Promise.resolve({ data: [] }),
    tab === "nc" ? supabase.from("nonconformities").select("*, ticket:tickets(number)").order("created_on", { ascending: false }) : Promise.resolve({ data: [] }),
    tab === "reactivite" ? supabase.from("tickets").select("id", { count: "exact", head: true }) : Promise.resolve({ count: 0 }),
  ]);
  const ticketOptions =
    tab === "nc"
      ? ((await supabase.from("tickets").select("id, number, title").order("created_at", { ascending: false }).limit(300)).data ?? []).map((t) => ({ id: t.id, label: `${t.number} – ${t.title}`.slice(0, 90) }))
      : [];

  const machines = (machinesRes.data ?? []).map((m) => ({ id: m.id, label: m.name, hidden: m.hidden }));
  const machineOptions = machines.filter((m) => !m.hidden);
  const refs = refsRes.data ?? [];
  const list = (l: string) => refs.filter((r) => r.list === l && !r.hidden).map((r) => ({ id: r.id, label: r.label }));
  const label = (id: string | null) => (id ? (refs.find((r) => r.id === id)?.label ?? machines.find((m) => m.id === id)?.label ?? "") : "");
  const versions = list("version");
  const days = (n: number | null) => (n == null ? "" : `${n} j`);

  // Pré-remplissage d'une NC depuis un ticket (« Créer une NC »)
  let prefill: Record<string, string | number | null> | null = null;
  if (tab === "nc" && isUuid(params.depuis)) {
    const { data: t } = await supabase.from("tickets").select("id, number, title, description, machine_id, version_id, created_at").eq("id", params.depuis).maybeSingle();
    if (t) prefill = { ticket_id: t.id, machine_id: t.machine_id, version_id: t.version_id, created_on: localDate(t.created_at), description: `${t.number} – ${t.title}${t.description ? ` : ${t.description}` : ""}`.slice(0, 2000) };
  }

  let editor: React.ReactNode = null;

  if (tab === "delai") {
    const rows: RegisterRow[] = (docs.data ?? []).map((doc) => {
      const st = docStatus(doc, today);
      return {
        id: doc.id,
        machineId: doc.machine_id,
        search: `${doc.reference ?? ""} ${doc.designation ?? ""} ${label(doc.machine_id)} ${doc.comment ?? ""}`,
        values: { ...doc },
        cells: {
          machine: { text: label(doc.machine_id) },
          version: { text: label(doc.version_id) },
          reference: { text: doc.reference ?? "", mono: true },
          designation: { text: doc.designation ?? "" },
          planned: { text: d(doc.planned_date) },
          available: { text: d(doc.available_date) },
          status: st.status === "a_lheure" ? { text: "À l'heure", tone: "ok" } : st.status === "en_retard" ? { text: "En retard", tone: "ko" } : { text: "À venir", tone: "muted" },
          late: { text: st.lateDays ? `${st.lateDays} j` : st.lateDays === 0 ? "0" : "" },
          comment: { text: doc.comment ?? "" },
        },
      };
    });
    const late = rows.filter((r) => r.cells.status.text === "En retard").length;
    const onTime = rows.filter((r) => r.cells.status.text === "À l'heure").length;
    const columns: RegisterColumn[] = [
      { key: "machine", label: "Machine" },
      { key: "version", label: "Version" },
      { key: "reference", label: "Référence" },
      { key: "designation", label: "Désignation" },
      { key: "planned", label: "Date prévue" },
      { key: "available", label: "Mise à disposition" },
      { key: "status", label: "Statut" },
      { key: "late", label: "Retard", align: "right" },
      { key: "comment", label: "Commentaire", className: "max-w-56 truncate" },
    ];
    const fields: RegisterField[] = [
      { key: "machine_id", label: "Machine", type: "select", options: machineOptions, required: true },
      { key: "version_id", label: "Version", type: "select", options: versions },
      { key: "reference", label: "Référence document", type: "text", placeholder: "DOC-0000360" },
      { key: "designation", label: "Désignation document", type: "text", placeholder: "Axe caméra" },
      { key: "planned_date", label: "Date prévue", type: "date", required: true },
      { key: "available_date", label: "Date de mise à disposition", type: "date", hint: "Vide tant que le document n'est pas disponible" },
      { key: "comment", label: "Commentaire", type: "textarea", wide: true },
    ];
    editor = (
      <RegisterEditor
        table="method_documents"
        title="Délai – dossiers attendus par machine et version"
        description="Une ligne par document attendu. À l'heure si mis à disposition au plus tard à la date prévue ; en retard si mis à disposition après, ou si la date prévue est dépassée sans mise à disposition."
        summary={`${onTime} à l'heure · ${late} en retard · ${rows.length - onTime - late} à venir`}
        columns={columns}
        rows={rows}
        fields={fields}
        machines={machineOptions}
        addLabel="Ajouter un document"
        canEdit={canEdit}
      />
    );
  }

  if (tab === "qualite") {
    const causes = list("anomaly_cause");
    const rows: RegisterRow[] = (controls.data ?? []).map((c) => {
      const a = (c.anomalies ?? {}) as Record<string, number>;
      return {
        id: c.id,
        machineId: c.machine_id,
        search: `${label(c.machine_id)} ${label(c.version_id)} ${c.comment ?? ""}`,
        values: { ...c, ...Object.fromEntries(causes.map((k) => [`anomaly:${k.id}`, a[k.id] ?? null])), anomalies: null },
        cells: {
          machine: { text: label(c.machine_id) },
          version: { text: label(c.version_id) },
          date: { text: d(c.control_date) },
          controlled: { text: String(c.controlled) },
          withAnomaly: { text: String(c.anomalies_total), tone: c.anomalies_total ? "warn" : "ok" },
          ...Object.fromEntries(causes.map((k) => [`c:${k.id}`, { text: a[k.id] ? String(a[k.id]) : "" }])),
          rate: { text: `${Math.round((c.anomalies_total / c.controlled) * 1000) / 10} %` },
          comment: { text: c.comment ?? "" },
        },
      };
    });
    const totalControlled = rows.reduce((s, r) => s + Number(r.values.controlled ?? 0), 0);
    const totalAnomalies = (controls.data ?? []).reduce((s, c) => s + c.anomalies_total, 0);
    editor = (
      <RegisterEditor
        table="quality_controls"
        title="Qualité – anomalies des données industrielles"
        description="Une ligne par contrôle. Taux = dossiers avec anomalie Méthodes / dossiers contrôlés × 100, toutes dates confondues. La date du contrôle est informative."
        summary={`${totalAnomalies} dossier(s) en anomalie / ${totalControlled} contrôlé(s)`}
        columns={[
          { key: "machine", label: "Machine" },
          { key: "version", label: "Version" },
          { key: "date", label: "Date du contrôle" },
          { key: "controlled", label: "Contrôlés", align: "right" },
          { key: "withAnomaly", label: "Avec anomalie", align: "center" },
          ...causes.map((k) => ({ key: `c:${k.id}`, label: k.label, align: "right" as const })),
          { key: "rate", label: "Taux", align: "right" },
          { key: "comment", label: "Commentaire", className: "max-w-56 truncate" },
        ]}
        rows={rows}
        fields={[
          { key: "machine_id", label: "Machine", type: "select", options: machineOptions, required: true },
          { key: "version_id", label: "Version", type: "select", options: versions },
          { key: "control_date", label: "Date du contrôle", type: "date" },
          { key: "controlled", label: "Dossiers contrôlés", type: "number", required: true },
          ...causes.map((k) => ({ key: `anomaly:${k.id}`, label: `Anomalies – ${k.label}`, type: "number" as const })),
          { key: "comment", label: "Commentaire", type: "textarea", wide: true },
        ]}
        machines={machineOptions}
        addLabel="Ajouter un contrôle"
        canEdit={canEdit}
      />
    );
  }

  if (tab === "reactivite") {
    const rows: RegisterRow[] = (requests.data ?? []).map((r) => {
      const delay = r.closed_on ? processingDays(r.requested_on, r.closed_on, settings.delay_mode) : null;
      const age = r.closed_on ? null : processingDays(r.requested_on, today, "calendaires");
      return {
        id: r.id,
        search: `${r.number ?? ""} ${r.subject ?? ""} ${label(r.service_id)} ${r.comment ?? ""}`,
        values: { ...r },
        cells: {
          number: { text: r.number ?? "", mono: true },
          requested: { text: d(r.requested_on) },
          service: { text: label(r.service_id) },
          subject: { text: r.subject ?? "" },
          closed: { text: d(r.closed_on) },
          status: r.closed_on ? { text: "Clôturée", tone: "ok" } : { text: "En cours", tone: "info" },
          delay: { text: days(delay) },
          age: { text: days(age) },
        },
      };
    });
    editor = (
      <RegisterEditor
        table="method_requests"
        title="Réactivité – journal des demandes"
        description="Les tickets du site sont comptés automatiquement (date de création → date de résolution). Saisissez ici les autres demandes reçues par le Bureau Méthode (téléphone, e-mail, réunion…)."
        summary={`${ticketCount.count ?? 0} tickets (automatique) + ${rows.length} demande(s) saisie(s)`}
        columns={[
          { key: "number", label: "N° demande" },
          { key: "requested", label: "Date" },
          { key: "service", label: "Service demandeur" },
          { key: "subject", label: "Objet", className: "max-w-72" },
          { key: "closed", label: "Clôture" },
          { key: "status", label: "Statut" },
          { key: "delay", label: "Délai", align: "right" },
          { key: "age", label: "Ancienneté", align: "right" },
        ]}
        rows={rows}
        fields={[
          { key: "number", label: "N° demande", type: "text", placeholder: "DEM-004" },
          { key: "service_id", label: "Service demandeur", type: "select", options: list("service") },
          { key: "requested_on", label: "Date de la demande", type: "date", required: true },
          { key: "closed_on", label: "Date de clôture", type: "date" },
          { key: "subject", label: "Objet de la demande", type: "text", wide: true },
          { key: "comment", label: "Commentaire", type: "textarea", wide: true },
        ]}
        addLabel="Ajouter une demande"
        canEdit={canEdit}
      />
    );
  }

  if (tab === "nc") {
    const rows: RegisterRow[] = (ncs.data ?? []).map((n) => {
      const delay = n.closed_on ? processingDays(n.created_on, n.closed_on, settings.delay_mode) : null;
      const age = n.closed_on ? null : processingDays(n.created_on, today, "calendaires");
      return {
        id: n.id,
        machineId: n.machine_id,
        search: `${n.number} ${n.description ?? ""} ${label(n.machine_id)} ${label(n.cause_id)} ${n.ticket?.number ?? ""}`,
        values: { ...n, ticket: null } as unknown as Record<string, string | number | null>,
        cells: {
          number: { text: n.number, mono: true },
          machine: { text: `${label(n.machine_id)}${n.version_id ? ` ${label(n.version_id)}` : ""}` },
          cause: { text: label(n.cause_id) },
          origin: { text: label(n.origin_id) },
          description: { text: n.description ?? "" },
          created: { text: d(n.created_on) },
          closed: { text: d(n.closed_on) },
          status: n.closed_on ? { text: "Clôturée", tone: "ok" } : { text: "En cours", tone: "warn" },
          delay: { text: days(delay) },
          age: { text: days(age) },
          ticket: { text: n.ticket?.number ?? "", mono: true },
        },
      };
    });
    editor = (
      <RegisterEditor
        table="nonconformities"
        title="Non-conformités – journal des NC"
        description="Une ligne par NC (numéro attribué automatiquement si vide). Statut, délai et ancienneté sont calculés automatiquement. Une NC peut être créée depuis un ticket (bouton « Créer une NC »)."
        summary={`${rows.filter((r) => r.cells.status.text === "En cours").length} en cours · ${rows.filter((r) => r.cells.status.text === "Clôturée").length} clôturée(s)`}
        columns={[
          { key: "number", label: "N° NC" },
          { key: "machine", label: "Machine" },
          { key: "cause", label: "Cause première" },
          { key: "origin", label: "Origine" },
          { key: "description", label: "Description", className: "max-w-72" },
          { key: "created", label: "Création" },
          { key: "closed", label: "Clôture" },
          { key: "status", label: "Statut" },
          { key: "delay", label: "Délai", align: "right" },
          { key: "age", label: "Ancienneté", align: "right" },
          { key: "ticket", label: "Ticket" },
        ]}
        rows={rows}
        fields={[
          { key: "number", label: "N° NC", type: "text", hint: "Vide = numéro automatique (NC-AAAA-001)" },
          { key: "machine_id", label: "Machine", type: "select", options: machineOptions, required: true },
          { key: "version_id", label: "Version", type: "select", options: versions },
          { key: "cause_id", label: "Cause première", type: "select", options: list("nc_cause") },
          { key: "origin_id", label: "Origine", type: "select", options: list("nc_origin") },
          { key: "created_on", label: "Date de création", type: "date", required: true },
          { key: "closed_on", label: "Date de clôture", type: "date" },
          { key: "description", label: "Description de la NC", type: "textarea", wide: true },
          { key: "action", label: "Action / commentaire", type: "textarea", wide: true },
          { key: "ticket_id", label: "Ticket lié", type: "select", options: ticketOptions, hint: "Renseigné automatiquement avec « Créer une non-conformité » depuis un ticket", wide: true },
        ]}
        machines={machineOptions}
        addLabel="Ajouter une NC"
        prefill={prefill}
        canEdit={canEdit}
      />
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Bureau Méthode · Indicateurs"
        title="Saisie des indicateurs"
        description="Les registres du classeur « Indicateurs Méthodes » : chaque saisie met à jour le tableau de bord immédiatement."
        actions={
          <Link href="/methode/dashboard" className={buttonClasses("secondary", "md")}>
            <BarChart3 className="size-4" /> Voir le tableau de bord
          </Link>
        }
      >
        <TicketsTabs user={user} />
        <nav className="scroll-thin flex w-fit max-w-full gap-1 overflow-x-auto rounded-full bg-sunken p-1" aria-label="Registres">
          {TABS.map((t) => (
            <Link
              key={t.key}
              href={`?onglet=${t.key}`}
              scroll={false}
              aria-current={tab === t.key ? "page" : undefined}
              className={cn(
                "inline-flex h-9 shrink-0 items-center whitespace-nowrap rounded-full px-4 text-[14px] font-medium transition-all",
                tab === t.key ? "bg-surface text-brand shadow-[0_2px_8px_rgb(21_43_92/0.12)]" : "text-subtle hover:text-fg",
              )}
            >
              {t.label}
              <span className="ml-1.5 hidden text-[12px] font-normal text-subtle xl:inline">{t.hint}</span>
            </Link>
          ))}
        </nav>
      </PageHeader>
      {tab === "import" ? (canEdit ? <ImportPanel canSettings={can(user, "access_settings")} /> : <p className="text-muted">Vous n&apos;avez pas le droit de saisir les indicateurs.</p>) : editor}
    </div>
  );
}
