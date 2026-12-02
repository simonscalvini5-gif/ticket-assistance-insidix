import { can, getCurrentUser } from "@/lib/auth";
import { addSheet, argb, newWorkbook, TICKET_COLUMNS, ticketRow, workbookResponse } from "@/lib/export/excel";
import { getAppearance } from "@/lib/settings";
import { createClient } from "@/lib/supabase/server";
import { TICKET_SELECT } from "@/lib/tickets/queries";
import { ROLE_LABELS } from "@/lib/permissions";

const d = (v: string | null) => (v ? new Date(v) : null);

/** Export complet (Paramètres › Données). Lecture avec la session de l'utilisateur (RLS). */
export async function GET() {
  const user = await getCurrentUser();
  if (!user || !can(user, "access_settings")) return new Response("Accès refusé", { status: 403 });
  const supabase = await createClient();
  const [tickets, events, comments, files, profiles, workshops, stations, machines, types, crits, causes, contacts, recipients, audit] = await Promise.all([
    supabase.from("tickets").select(TICKET_SELECT).order("created_at").limit(50000),
    supabase.from("ticket_events").select("created_at, type, actor_name, data, ticket:tickets(number)").order("created_at").limit(100000),
    supabase.from("ticket_comments").select("created_at, author_name, author_email, is_external, body, ticket:tickets(number)").order("created_at").limit(100000),
    supabase.from("ticket_attachments").select("created_at, file_name, mime_type, size_bytes, uploaded_by_name, ticket:tickets(number)").order("created_at").limit(100000),
    supabase.from("profiles").select("first_name, last_name, email, role, active, can_manage_settings, created_at, workshop:workshops(name)").order("last_name"),
    supabase.from("workshops").select("name, position, hidden").order("position"),
    supabase.from("workstations").select("name, position, hidden, workshop:workshops(name)").order("position"),
    supabase.from("machines").select("name, position, hidden, workstation:workstations(name)").order("position"),
    supabase.from("request_types").select("label, description, icon, color, is_suggestion, hidden, position").order("position"),
    supabase.from("criticality_levels").select("label, description, color, target_minutes, hidden, position").order("position"),
    supabase.from("resolution_causes").select("label, hidden, position").order("position"),
    supabase.from("contacts").select("name, email, organization, category, phone, notes").order("name"),
    supabase.from("notification_recipients").select("email, name, active, criticality:criticality_levels(label), type:request_types(label)"),
    supabase.from("audit_log").select("created_at, actor_name, action, entity, entity_id, details").order("created_at", { ascending: false }).limit(50000),
  ]);

  const a = await getAppearance();
  const wb = newWorkbook(a.site_name);
  const brand = argb(a.primary_color);
  const yes = (b: boolean) => (b ? "Oui" : "Non");

  addSheet(wb, "Tickets", TICKET_COLUMNS, (tickets.data ?? []).map(ticketRow), brand);
  addSheet(
    wb,
    "Historique",
    [
      { header: "Date", key: "created_at", width: 18, numFmt: "dd/mm/yyyy hh:mm" },
      { header: "Ticket", key: "ticket", width: 16 },
      { header: "Auteur", key: "actor", width: 24 },
      { header: "Événement", key: "type", width: 16 },
      { header: "Détails", key: "data", width: 80 },
    ],
    (events.data ?? []).map((e) => ({ created_at: d(e.created_at), ticket: e.ticket?.number, actor: e.actor_name, type: e.type, data: JSON.stringify(e.data) })),
    brand,
  );
  addSheet(
    wb,
    "Commentaires",
    [
      { header: "Date", key: "created_at", width: 18, numFmt: "dd/mm/yyyy hh:mm" },
      { header: "Ticket", key: "ticket", width: 16 },
      { header: "Auteur", key: "author", width: 24 },
      { header: "Externe", key: "external", width: 10 },
      { header: "Texte", key: "body", width: 80 },
    ],
    (comments.data ?? []).map((c) => ({ created_at: d(c.created_at), ticket: c.ticket?.number, author: c.author_name ?? c.author_email, external: yes(c.is_external), body: c.body })),
    brand,
  );
  addSheet(
    wb,
    "Pièces jointes",
    [
      { header: "Date", key: "created_at", width: 18, numFmt: "dd/mm/yyyy hh:mm" },
      { header: "Ticket", key: "ticket", width: 16 },
      { header: "Fichier", key: "file_name", width: 36 },
      { header: "Type", key: "mime_type", width: 16 },
      { header: "Taille (octets)", key: "size_bytes", width: 14 },
      { header: "Ajouté par", key: "by", width: 22 },
    ],
    (files.data ?? []).map((f) => ({ ...f, created_at: d(f.created_at), ticket: f.ticket?.number, by: f.uploaded_by_name })),
    brand,
  );
  addSheet(
    wb,
    "Utilisateurs",
    [
      { header: "Prénom", key: "first_name" },
      { header: "Nom", key: "last_name" },
      { header: "E-mail", key: "email", width: 32 },
      { header: "Rôle", key: "role", width: 16 },
      { header: "Atelier", key: "workshop", width: 20 },
      { header: "Droit Paramètres", key: "settings" },
      { header: "Actif", key: "active" },
      { header: "Créé le", key: "created_at", width: 18, numFmt: "dd/mm/yyyy" },
    ],
    (profiles.data ?? []).map((p) => ({ ...p, role: ROLE_LABELS[p.role], workshop: p.workshop?.name, settings: yes(p.can_manage_settings), active: yes(p.active), created_at: d(p.created_at) })),
    brand,
  );
  addSheet(wb, "Ateliers", [{ header: "Atelier", key: "name", width: 28 }, { header: "Ordre", key: "position" }, { header: "Masqué", key: "hidden" }], (workshops.data ?? []).map((w) => ({ ...w, hidden: yes(w.hidden) })), brand);
  addSheet(wb, "Postes", [{ header: "Poste", key: "name", width: 28 }, { header: "Atelier", key: "parent", width: 24 }, { header: "Ordre", key: "position" }, { header: "Masqué", key: "hidden" }], (stations.data ?? []).map((s) => ({ ...s, parent: s.workshop?.name, hidden: yes(s.hidden) })), brand);
  addSheet(wb, "Machines", [{ header: "Machine", key: "name", width: 28 }, { header: "Poste", key: "parent", width: 24 }, { header: "Ordre", key: "position" }, { header: "Masqué", key: "hidden" }], (machines.data ?? []).map((m) => ({ ...m, parent: m.workstation?.name, hidden: yes(m.hidden) })), brand);
  addSheet(
    wb,
    "Types de demande",
    [{ header: "Libellé", key: "label", width: 30 }, { header: "Description", key: "description", width: 36 }, { header: "Icône", key: "icon" }, { header: "Couleur", key: "color" }, { header: "Suggestion", key: "sug" }, { header: "Masqué", key: "hidden" }],
    (types.data ?? []).map((t) => ({ ...t, sug: yes(t.is_suggestion), hidden: yes(t.hidden) })),
    brand,
  );
  addSheet(
    wb,
    "Criticité",
    [{ header: "Niveau", key: "label", width: 22 }, { header: "Description", key: "description", width: 36 }, { header: "Couleur", key: "color" }, { header: "Délai cible (min)", key: "target_minutes" }, { header: "Masqué", key: "hidden" }],
    (crits.data ?? []).map((c) => ({ ...c, hidden: yes(c.hidden) })),
    brand,
  );
  addSheet(wb, "Causes", [{ header: "Cause", key: "label", width: 34 }, { header: "Masqué", key: "hidden" }], (causes.data ?? []).map((c) => ({ ...c, hidden: yes(c.hidden) })), brand);
  addSheet(wb, "Contacts", [{ header: "Nom", key: "name", width: 26 }, { header: "E-mail", key: "email", width: 32 }, { header: "Organisation", key: "organization", width: 22 }, { header: "Catégorie", key: "category" }, { header: "Téléphone", key: "phone" }, { header: "Notes", key: "notes", width: 40 }], contacts.data ?? [], brand);
  addSheet(
    wb,
    "Destinataires",
    [{ header: "E-mail", key: "email", width: 32 }, { header: "Nom", key: "name", width: 22 }, { header: "Criticité", key: "crit", width: 18 }, { header: "Type", key: "type", width: 26 }, { header: "Actif", key: "active" }],
    (recipients.data ?? []).map((r) => ({ email: r.email, name: r.name, crit: r.criticality?.label ?? "Toutes", type: r.type?.label ?? "Tous", active: yes(r.active) })),
    brand,
  );
  addSheet(
    wb,
    "Journal des actions",
    [
      { header: "Date", key: "created_at", width: 18, numFmt: "dd/mm/yyyy hh:mm" },
      { header: "Par", key: "actor_name", width: 24 },
      { header: "Action", key: "action", width: 16 },
      { header: "Élément", key: "entity", width: 20 },
      { header: "Détails", key: "details", width: 90 },
    ],
    (audit.data ?? []).map((l) => ({ ...l, created_at: d(l.created_at), details: JSON.stringify(l.details) })),
    brand,
  );

  return workbookResponse(wb, `export-complet-${new Date().toISOString().slice(0, 10)}.xlsx`);
}
