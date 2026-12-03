import type { Metadata } from "next";
import Link from "next/link";
import { ChevronLeft, ChevronRight, FileSpreadsheet } from "lucide-react";
import { DataTools } from "@/components/settings/data-tools";
import { Section } from "@/components/settings/section";
import { buttonClasses } from "@/components/ui/button";
import { requirePermission } from "@/lib/auth";
import { formatDateTime, nowMs } from "@/lib/format";
import { DEFAULT_GENERAL, type GeneralSettings } from "@/lib/settings";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Données" };

const ENTITY: Record<string, string> = {
  workshops: "Ateliers",
  workstations: "Postes",
  machines: "Machines",
  request_types: "Types de demande",
  criticality_levels: "Criticité",
  resolution_causes: "Causes",
  form_fields: "Formulaire",
  role_permissions: "Droits",
  contacts: "Contacts",
  notification_recipients: "Destinataires",
  email_templates: "Modèles d'e-mails",
  app_settings: "Réglages",
  profiles: "Utilisateurs",
  tickets: "Tickets",
};

const PAGE = 30;

function show(v: unknown): string {
  if (v == null || v === "") return "∅";
  if (typeof v === "boolean") return v ? "oui" : "non";
  if (typeof v === "object") return JSON.stringify(v).slice(0, 80);
  return String(v).slice(0, 80);
}

function summary(details: unknown): string[] {
  const d = (details ?? {}) as { changements?: Record<string, unknown> };
  const ch = d.changements ?? {};
  return Object.entries(ch)
    .filter(([k]) => !["id", "position", "code"].includes(k) || Object.keys(ch).length <= 2)
    .slice(0, 5)
    .map(([k, val]) => {
      if (val && typeof val === "object" && "avant" in (val as object)) {
        const { avant, apres } = val as { avant: unknown; apres: unknown };
        // Réglages JSON : uniquement les sous-champs modifiés
        if (avant && apres && typeof avant === "object" && typeof apres === "object" && !Array.isArray(avant)) {
          const a = avant as Record<string, unknown>;
          const b = apres as Record<string, unknown>;
          return Object.keys(b)
            .filter((key) => JSON.stringify(a[key]) !== JSON.stringify(b[key]))
            .map((key) => `${key} : ${show(a[key])} → ${show(b[key])}`)
            .join("\n");
        }
        return `${k} : ${show(avant)} → ${show(apres)}`;
      }
      return `${k} : ${show(val)}`;
    });
}

export default async function DataPage({ searchParams }: { searchParams: Promise<{ page?: string; entite?: string }> }) {
  await requirePermission("access_settings");
  const params = await searchParams;
  const page = Math.max(1, Number(params.page) || 1);
  const entity = params.entite && params.entite in ENTITY ? params.entite : null;
  const supabase = await createClient();

  const { data: general } = await supabase.from("app_settings").select("value").eq("key", "general").maybeSingle();
  const g = { ...DEFAULT_GENERAL, ...((general?.value ?? {}) as Partial<GeneralSettings>) };
  const before = new Date(nowMs() - g.archive_after_days * 24 * 3600_000).toISOString();

  let logQuery = supabase.from("audit_log").select("id, actor_name, action, entity, entity_id, details, created_at", { count: "exact" }).order("created_at", { ascending: false });
  if (entity) logQuery = logQuery.eq("entity", entity);
  const [logs, eligible, archived] = await Promise.all([
    logQuery.range((page - 1) * PAGE, page * PAGE - 1),
    supabase.from("tickets").select("id", { count: "exact", head: true }).in("status", ["cloture", "rejete"]).eq("archived", false).lt("closed_at", before),
    supabase.from("tickets").select("id", { count: "exact", head: true }).eq("archived", true),
  ]);
  const pages = Math.max(1, Math.ceil((logs.count ?? 0) / PAGE));
  const href = (p: number) => `?${new URLSearchParams({ ...(entity ? { entite: entity } : {}), page: String(p) })}`;

  return (
    <>
      <Section
        title="Exporter toutes les données"
        description="Classeur Excel complet : tickets, historique, commentaires, pièces jointes, utilisateurs, listes, contacts, destinataires et journal des actions."
        actions={
          <a href="/api/export/donnees" className={buttonClasses("primary", "md")}>
            <FileSpreadsheet className="size-4" /> Télécharger (Excel)
          </a>
        }
      >
        <p className="text-sm text-muted">Conservez cet export en lieu sûr : il contient des données personnelles (noms, adresses e-mail).</p>
      </Section>

      <DataTools general={g} eligible={eligible.count ?? 0} archived={archived.count ?? 0} />

      <Section title="Journal des actions" description="Qui a modifié quel paramètre, et quand. Les actions sur les tickets sont dans l'historique de chaque ticket.">
        <div className="mb-4 flex flex-wrap gap-1.5">
          <Link href="?" className={cn("rounded-sm border px-2.5 py-1 font-mono text-[11px] uppercase tracking-[0.06em]", !entity ? "border-fg bg-fg text-bg" : "border-line text-muted hover:border-line-strong hover:text-fg")}>
            Tout
          </Link>
          {Object.entries(ENTITY).map(([k, l]) => (
            <Link key={k} href={`?entite=${k}`} className={cn("rounded-sm border px-2.5 py-1 font-mono text-[11px] uppercase tracking-[0.06em]", entity === k ? "border-fg bg-fg text-bg" : "border-line text-muted hover:border-line-strong hover:text-fg")}>
              {l}
            </Link>
          ))}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead>
              <tr className="border-b border-line font-mono text-[10.5px] font-medium uppercase tracking-[0.1em] text-subtle">
                <th className="py-2.5 pr-3">Date</th>
                <th className="py-2.5 pr-3">Par</th>
                <th className="py-2.5 pr-3">Action</th>
                <th className="py-2.5">Détail</th>
              </tr>
            </thead>
            <tbody>
              {(logs.data ?? []).map((l) => {
                const lines = summary(l.details);
                const label = (l.details as { libelle?: string } | null)?.libelle;
                return (
                  <tr key={l.id} className="border-b border-line/60 align-top last:border-0">
                    <td className="whitespace-nowrap py-3 pr-3 text-muted">{formatDateTime(l.created_at)}</td>
                    <td className="py-3 pr-3 font-medium text-fg">{l.actor_name ?? "Système"}</td>
                    <td className="py-3 pr-3">
                      <span className="rounded-sm border border-line px-1.5 py-0.5 font-mono text-[10.5px] text-muted">{ENTITY[l.entity] ?? l.entity}</span>
                      <span className="ml-1.5 text-fg">{l.action}</span>
                    </td>
                    <td className="py-3 text-muted">
                      {label && <p className="font-medium text-fg">{label}</p>}
                      {lines.map((x) => (
                        <p key={x} className="whitespace-pre-line break-all font-mono text-xs">
                          {x}
                        </p>
                      ))}
                    </td>
                  </tr>
                );
              })}
              {(logs.data ?? []).length === 0 && (
                <tr>
                  <td colSpan={4} className="py-8 text-center text-subtle">
                    Aucune action enregistrée.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        {pages > 1 && (
          <nav className="mt-4 flex items-center justify-center gap-3">
            <Link href={href(page - 1)} className={cn(buttonClasses("secondary", "sm"), page <= 1 && "pointer-events-none opacity-40")}>
              <ChevronLeft className="size-4" />
            </Link>
            <span className="text-sm text-muted">
              {page} / {pages}
            </span>
            <Link href={href(page + 1)} className={cn(buttonClasses("secondary", "sm"), page >= pages && "pointer-events-none opacity-40")}>
              <ChevronRight className="size-4" />
            </Link>
          </nav>
        )}
      </Section>
    </>
  );
}
