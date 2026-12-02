/**
 * Script de démarrage / données de test.
 *
 *   npm run seed            → données de démonstration complètes :
 *                             2 admins, 2 Bureau Méthode, 10 opérateurs,
 *                             ateliers/postes/machines, contacts, 30 tickets.
 *   npm run seed -- --prod  → production : uniquement les administrateurs
 *                             (sans mot de passe : un lien d'invitation est affiché)
 *                             et les destinataires automatiques.
 *
 * Toutes les adresses viennent du fichier .env.local (jamais du code).
 */
import { config } from "dotenv";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "../src/lib/supabase/database.types";

config({ path: ".env.local" });
config();

const PROD = process.argv.includes("--prod");

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !serviceKey) {
  console.error("✖ NEXT_PUBLIC_SUPABASE_URL et SUPABASE_SERVICE_ROLE_KEY doivent être définis dans .env.local");
  process.exit(1);
}

const db: SupabaseClient<Database> = createClient<Database>(url, serviceKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const PASSWORD = process.env.SEED_DEFAULT_PASSWORD || "Tdm-Demo-2026!";
const DOMAIN = process.env.SEED_TEST_EMAIL_DOMAIN || "example.com";
const APP_URL = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

type Role = Database["public"]["Enums"]["user_role"];
type Status = Database["public"]["Enums"]["ticket_status"];

// ---------------------------------------------------------------------------
// Utilitaires
// ---------------------------------------------------------------------------
function parsePeople(raw: string | undefined): { first: string; last: string; email: string }[] {
  if (!raw) return [];
  return raw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
    .map((entry) => {
      const m = entry.match(/^(.*?)\s*<([^>]+)>$/);
      const name = (m ? m[1] : entry.split("@")[0].replace(/[._]/g, " ")).trim();
      const email = (m ? m[2] : entry).trim().toLowerCase();
      const [first, ...rest] = name.split(/\s+/);
      return { first: capitalize(first ?? ""), last: rest.map(capitalize).join(" "), email };
    });
}

function capitalize(s: string) {
  return s ? s[0].toUpperCase() + s.slice(1) : s;
}

function slug(s: string) {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ".")
    .replace(/^\.|\.$/g, "");
}

// Générateur pseudo-aléatoire déterministe (données identiques à chaque exécution)
let seedState = 20260042;
function rand() {
  seedState = (seedState * 1664525 + 1013904223) % 4294967296;
  return seedState / 4294967296;
}
function pick<T>(arr: T[]): T {
  return arr[Math.floor(rand() * arr.length)];
}
function between(min: number, max: number) {
  return Math.round(min + rand() * (max - min));
}

async function ensureUser(p: {
  first: string;
  last: string;
  email: string;
  role: Role;
  workshopId?: string | null;
  canManageSettings?: boolean;
  withPassword: boolean;
}): Promise<string> {
  const { data: existing } = await db.from("profiles").select("id").eq("email", p.email).maybeSingle();
  if (existing) return existing.id;

  const { data, error } = await db.auth.admin.createUser({
    email: p.email,
    password: p.withPassword ? PASSWORD : undefined,
    email_confirm: true,
    app_metadata: {
      role: p.role,
      first_name: p.first,
      last_name: p.last,
      workshop_id: p.workshopId ?? null,
      can_manage_settings: p.canManageSettings ?? false,
    },
    user_metadata: { first_name: p.first, last_name: p.last },
  });
  if (error || !data.user) throw new Error(`Création du compte ${p.email} impossible : ${error?.message}`);

  if (!p.withPassword) {
    const { data: link } = await db.auth.admin.generateLink({ type: "recovery", email: p.email });
    const hashed = link?.properties?.hashed_token;
    if (hashed) {
      console.log(
        `   ↳ Lien pour choisir le mot de passe de ${p.email} :\n     ${APP_URL}/auth/confirm?token_hash=${hashed}&type=recovery&next=/reinitialiser-mot-de-passe`,
      );
    }
  }
  return data.user.id;
}

async function ensureRecipients() {
  const emails = (process.env.DEFAULT_NOTIFICATION_RECIPIENTS || "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  if (emails.length === 0) {
    console.log("ℹ DEFAULT_NOTIFICATION_RECIPIENTS est vide : aucun destinataire automatique créé.");
    return;
  }
  const { data: existing } = await db.from("notification_recipients").select("email");
  const known = new Set((existing ?? []).map((r) => r.email.toLowerCase()));
  const toAdd = emails.filter((e) => !known.has(e));
  if (toAdd.length) {
    const { error } = await db.from("notification_recipients").insert(toAdd.map((email) => ({ email })));
    if (error) throw error;
  }
  console.log(`✔ Destinataires automatiques : ${emails.join(", ")}`);
}

// ---------------------------------------------------------------------------
// Listes de l'atelier (démo)
// ---------------------------------------------------------------------------
const LAYOUT: { workshop: string; stations: { name: string; machines: string[] }[] }[] = [
  {
    workshop: "Emboutissage",
    stations: [
      { name: "Ligne presses", machines: ["Presse 1", "Presse 2", "Presse 3", "Presse 4"] },
      { name: "Changement d'outils", machines: ["Pont roulant 5 t", "Table de bridage"] },
    ],
  },
  {
    workshop: "Usinage",
    stations: [
      { name: "Tournage", machines: ["Tour CN Mazak", "Tour CN Okuma"] },
      { name: "Fraisage", machines: ["Centre d'usinage DMG", "Fraiseuse Huron"] },
      { name: "Ébavurage", machines: ["Ébavureuse"] },
    ],
  },
  {
    workshop: "Soudure",
    stations: [
      { name: "Cellule robot", machines: ["Robot de soudure R1", "Robot de soudure R2"] },
      { name: "Soudure manuelle", machines: ["Poste TIG", "Poste MIG"] },
    ],
  },
  {
    workshop: "Assemblage",
    stations: [
      { name: "Poste A1", machines: ["Visseuse asservie", "Presse à sertir"] },
      { name: "Poste A2", machines: ["Banc de test étanchéité"] },
    ],
  },
  {
    workshop: "Contrôle & Expédition",
    stations: [
      { name: "Contrôle final", machines: ["Machine 3D Zeiss", "Banc de mesure"] },
      { name: "Expédition", machines: ["Filmeuse", "Imprimante étiquettes"] },
    ],
  },
];

async function ensureLayout() {
  const { count } = await db.from("workshops").select("id", { count: "exact", head: true });
  if ((count ?? 0) === 0) {
    for (const [wi, w] of LAYOUT.entries()) {
      const { data: ws, error } = await db.from("workshops").insert({ name: w.workshop, position: wi + 1 }).select("id").single();
      if (error) throw error;
      for (const [si, s] of w.stations.entries()) {
        const { data: st, error: e2 } = await db
          .from("workstations")
          .insert({ name: s.name, workshop_id: ws.id, position: si + 1 })
          .select("id")
          .single();
        if (e2) throw e2;
        const { error: e3 } = await db
          .from("machines")
          .insert(s.machines.map((m, mi) => ({ name: m, workstation_id: st.id, position: mi + 1 })));
        if (e3) throw e3;
      }
    }
    console.log("✔ Ateliers, postes et machines de démonstration créés");
  }
}

async function ensureContacts() {
  const { count } = await db.from("contacts").select("id", { count: "exact", head: true });
  if ((count ?? 0) > 0) return;
  const { error } = await db.from("contacts").insert([
    { name: "Service maintenance", email: `maintenance@${DOMAIN}`, category: "maintenance", organization: "TDM" },
    { name: "Support informatique", email: `support.informatique@${DOMAIN}`, category: "interne", organization: "TDM" },
    { name: "Responsable qualité", email: `qualite@${DOMAIN}`, category: "interne", organization: "TDM" },
    { name: "Outilpro – SAV outillage", email: `sav@outilpro.${DOMAIN}`, category: "fournisseur", organization: "Outilpro" },
    { name: "Hydrauservice – dépannage", email: `depannage@hydrauservice.${DOMAIN}`, category: "maintenance", organization: "Hydrauservice" },
  ]);
  if (error) throw error;
  console.log("✔ Carnet de contacts de démonstration créé");
}

// ---------------------------------------------------------------------------
// Tickets de démonstration
// ---------------------------------------------------------------------------
type Scenario = {
  type: string;
  crit: "critique" | "haute" | "moyenne" | "basse";
  machine?: string;
  station?: string;
  title: string;
  description?: string;
  tried?: string;
  frequency?: Database["public"]["Enums"]["ticket_frequency"];
  stopped?: boolean;
  downtime?: number;
  parts?: number;
  scrapped?: number;
  people?: number;
  part?: string;
  current?: string;
  proposal?: string;
  gains?: string[];
  status: Status;
  cause?: string;
  action?: string;
  comment?: string;
};

const SCENARIOS: Scenario[] = [
  { type: "panne_machine", crit: "critique", machine: "Presse 3", title: "Presse 3 bloquée en position basse", description: "La presse s'est arrêtée en position basse, impossible de remonter le coulisseau. Alarme hydraulique au pupitre.", tried: "Réarmement du pupitre, arrêt d'urgence relâché.", frequency: "premiere_fois", stopped: true, downtime: 95, parts: 40, scrapped: 6, people: 3, part: "OF-24518", status: "cloture", cause: "Défaut électrique", action: "Remplacement du capteur de position haute et réglage de la came.", comment: "Capteur commandé en double pour le stock." },
  { type: "panne_machine", crit: "haute", machine: "Presse 2", title: "Fuite d'huile sur le vérin de la presse 2", description: "Flaque d'huile sous la presse, le niveau baisse en cours de poste.", tried: "Absorbant posé, niveau complété.", frequency: "recurrent", stopped: false, downtime: 20, people: 1, status: "resolu", cause: "Usure / casse mécanique", action: "Remplacement du joint de tige du vérin principal." },
  { type: "qualite", crit: "moyenne", machine: "Presse 1", title: "Bavures sur pièces réf. 2045-B", description: "Bavures importantes sur le bord découpé, environ 1 pièce sur 5.", tried: "Contrôle 100 % mis en place.", frequency: "recurrent", parts: 120, scrapped: 35, part: "2045-B", status: "en_cours", comment: "Contrôle de l'outil prévu au prochain changement de série." },
  { type: "process", crit: "moyenne", station: "Poste A2", title: "Gamme de montage obsolète au poste A2", description: "La gamme affichée ne correspond plus à la nouvelle version du produit (indice C).", frequency: "permanent", people: 2, status: "pris_en_charge" },
  { type: "outillage", crit: "haute", machine: "Presse 4", title: "Poinçon cassé sur l'outil OP20", description: "Poinçon de 8 mm cassé net, pièces sans trou.", tried: "Arrêt de la production sur cette référence.", frequency: "premiere_fois", stopped: true, downtime: 180, parts: 60, scrapped: 60, people: 2, part: "OF-24602", status: "cloture", cause: "Outillage défectueux", action: "Remplacement du poinçon et affûtage de la matrice." },
  { type: "informatique", crit: "moyenne", machine: "Imprimante étiquettes", title: "Imprimante étiquettes hors ligne", description: "Les étiquettes d'expédition ne sortent plus, message « hors ligne ».", tried: "Redémarrage de l'imprimante.", frequency: "occasionnel", people: 2, status: "resolu", cause: "Logiciel / informatique", action: "Réinstallation du pilote et adresse IP fixe." },
  { type: "securite", crit: "critique", machine: "Tour CN Mazak", title: "Carter de protection desserré sur le tour CN", description: "Le carter vibre et une vis manque, risque de projection.", frequency: "premiere_fois", stopped: true, downtime: 45, people: 1, status: "cloture", cause: "Usure / casse mécanique", action: "Fixation remplacée, contrôle des autres carters." },
  { type: "assistance", crit: "haute", machine: "Robot de soudure R1", title: "Besoin d'aide pour le réglage du robot R1", description: "Nouvelle référence à souder, le programme ne trouve pas le point de départ.", frequency: "premiere_fois", stopped: true, downtime: 60, people: 1, status: "en_cours" },
  { type: "suggestion", crit: "basse", station: "Poste A1", title: "Ajouter un support pour les gabarits", current: "Les gabarits sont posés sur l'établi et tombent régulièrement.", proposal: "Fixer un support mural à 3 emplacements à côté du poste.", gains: ["temps", "securite"], status: "cloture", action: "Support installé par la maintenance." },
  { type: "suggestion", crit: "basse", station: "Contrôle final", title: "Éclairage LED au poste de contrôle", current: "L'éclairage est faible, les défauts d'aspect sont difficiles à voir.", proposal: "Installer une rampe LED 5000 K au-dessus du marbre.", gains: ["qualite"], status: "en_cours" },
  { type: "panne_machine", crit: "haute", machine: "Presse 3", title: "Presse 3 : défaut graissage centralisé", description: "Alarme graissage toutes les 2 heures.", tried: "Remplissage du réservoir.", frequency: "recurrent", stopped: true, downtime: 30, people: 3, status: "resolu", cause: "Réglage / paramétrage", action: "Purge du circuit et réglage du cycle de graissage." },
  { type: "qualite", crit: "haute", machine: "Robot de soudure R2", title: "Cordons de soudure poreux", description: "Porosités visibles sur les cordons depuis le changement de bobine.", tried: "Vérification du débit de gaz.", frequency: "recurrent", parts: 80, scrapped: 12, part: "OF-24650", status: "en_attente_infos", comment: "Demande envoyée au fournisseur de fil pour le certificat matière." },
  { type: "outillage", crit: "moyenne", machine: "Visseuse asservie", title: "Embout de visseuse usé", description: "L'embout glisse sur les vis, couple non atteint.", frequency: "occasionnel", parts: 15, status: "nouveau" },
  { type: "informatique", crit: "basse", station: "Contrôle final", title: "Accès au logiciel de mesure pour un intérimaire", description: "Le nouvel intérimaire n'a pas de compte sur le logiciel de la machine 3D.", frequency: "premiere_fois", people: 1, status: "nouveau" },
  { type: "process", crit: "haute", station: "Ligne presses", title: "Attente chariot entre presse 2 et presse 3", description: "Les bacs s'accumulent, la presse 3 attend régulièrement l'approvisionnement.", frequency: "recurrent", downtime: 25, people: 2, status: "en_cours" },
  { type: "securite", crit: "haute", station: "Expédition", title: "Palettes stockées dans l'allée piétonne", description: "Palettes en attente d'expédition qui débordent sur le marquage piéton.", frequency: "recurrent", people: 4, status: "resolu", cause: "Méthode / mode opératoire", action: "Nouvelle zone tampon marquée au sol." },
  { type: "panne_machine", crit: "critique", machine: "Centre d'usinage DMG", title: "Centre d'usinage DMG : broche bloquée", description: "Alarme broche, impossible de relancer le cycle.", tried: "Mise hors tension 5 min.", frequency: "premiere_fois", stopped: true, downtime: 240, parts: 25, scrapped: 3, people: 2, status: "en_attente_infos", comment: "En attente du diagnostic du constructeur." },
  { type: "suggestion", crit: "basse", station: "Tournage", title: "Chariot d'outils dédié au tournage", current: "Les opérateurs vont chercher les outils au magasin à chaque changement.", proposal: "Un chariot avec les outils les plus utilisés à côté des tours.", gains: ["temps", "cout"], status: "nouveau" },
  { type: "qualite", crit: "moyenne", machine: "Banc de test étanchéité", title: "Faux rejets au banc d'étanchéité", description: "Pièces rejetées puis bonnes au second passage.", tried: "Nettoyage des joints du banc.", frequency: "recurrent", parts: 40, status: "pris_en_charge" },
  { type: "assistance", crit: "moyenne", station: "Soudure manuelle", title: "Formation au nouveau poste TIG", description: "Deux opérateurs ont besoin d'une formation sur le nouveau générateur.", people: 2, status: "cloture", cause: "Manque de formation", action: "Formation de 2 h réalisée par le fournisseur." },
  { type: "panne_machine", crit: "moyenne", machine: "Filmeuse", title: "Filmeuse : le film se déchire", description: "Le film casse à chaque début de cycle.", tried: "Changement de rouleau.", frequency: "recurrent", downtime: 15, people: 1, status: "nouveau" },
  { type: "suggestion", crit: "basse", station: "Ligne presses", title: "Affichage du planning de production sur écran", current: "Le planning papier est mis à jour une fois par jour.", proposal: "Un écran en bout de ligne avec le planning en temps réel.", gains: ["temps", "qualite"], status: "rejete" },
  { type: "outillage", crit: "haute", machine: "Presse 1", title: "Outil de découpe ébréché", description: "Ébréchure visible sur l'arête de coupe, bavures en hausse.", frequency: "premiere_fois", stopped: true, downtime: 70, parts: 30, scrapped: 10, status: "resolu", cause: "Usure / casse mécanique", action: "Rectification de l'outil." },
  { type: "informatique", crit: "haute", station: "Contrôle final", title: "Logiciel de mesure 3D ne démarre plus", description: "Message d'erreur de licence au démarrage.", frequency: "premiere_fois", stopped: true, downtime: 120, people: 2, status: "cloture", cause: "Logiciel / informatique", action: "Renouvellement de la licence et redémarrage du serveur." },
  { type: "securite", crit: "moyenne", station: "Poste A1", title: "Plan de travail trop bas au poste A1", description: "Posture penchée pendant tout le poste, douleurs au dos.", frequency: "permanent", people: 3, status: "pris_en_charge" },
  { type: "panne_machine", crit: "haute", machine: "Presse 3", title: "Presse 3 : arrêt intempestif en cycle", description: "La presse s'arrête en cours de cycle sans message.", frequency: "recurrent", stopped: true, downtime: 50, parts: 20, people: 3, status: "en_cours" },
  { type: "process", crit: "basse", station: "Expédition", title: "Bons de livraison en double", description: "Deux bons sont imprimés pour chaque palette.", frequency: "permanent", status: "nouveau" },
  { type: "suggestion", crit: "basse", station: "Cellule robot", title: "Bac de récupération des chutes de fil", current: "Les chutes de fil tombent au sol autour du robot.", proposal: "Un bac aimanté sous la torche.", gains: ["securite", "qualite"], status: "en_attente_infos" },
  { type: "qualite", crit: "critique", machine: "Presse 2", title: "Pièces fissurées après emboutissage", description: "Fissures au niveau du rayon, lot complet suspect.", tried: "Lot bloqué en zone rouge.", frequency: "premiere_fois", stopped: true, downtime: 150, parts: 300, scrapped: 85, people: 4, part: "OF-24711", status: "resolu", cause: "Matière / composant non conforme", action: "Lot matière refusé, retour fournisseur, nouveau lot validé." },
  { type: "assistance", crit: "moyenne", machine: "Tour CN Okuma", title: "Aide pour transférer un programme sur le tour", description: "La clé USB n'est pas reconnue par la commande numérique.", frequency: "premiere_fois", people: 1, status: "nouveau" },
];

const OPERATORS = [
  ["Julien", "Martin"], ["Sophie", "Bernard"], ["Thomas", "Petit"], ["Camille", "Robert"], ["Nicolas", "Richard"],
  ["Laura", "Durand"], ["Mehdi", "Lefebvre"], ["Élodie", "Moreau"], ["Antoine", "Simon"], ["Inès", "Laurent"],
];
const METHODE = [
  ["Claire", "Dubois"],
  ["Karim", "Benali"],
];

const STATUS_FLOW: Status[] = ["nouveau", "pris_en_charge", "en_cours", "resolu", "cloture"];

async function seedTickets(ops: { id: string; name: string; workshopId: string | null }[], methode: { id: string; name: string }[]) {
  const { count } = await db.from("tickets").select("id", { count: "exact", head: true });
  if ((count ?? 0) > 0) {
    console.log("ℹ Des tickets existent déjà : tickets de démonstration non recréés.");
    return;
  }

  const [{ data: types }, { data: crits }, { data: causes }, { data: machines }, { data: stations }] = await Promise.all([
    db.from("request_types").select("id, code"),
    db.from("criticality_levels").select("id, code, target_minutes"),
    db.from("resolution_causes").select("id, label"),
    db.from("machines").select("id, name, workstation_id"),
    db.from("workstations").select("id, name, workshop_id"),
  ]);
  if (!types || !crits || !causes || !machines || !stations) throw new Error("Données de référence manquantes");

  const now = Date.now();
  const HOUR = 3600_000;
  // Dates de création réparties sur ~100 jours, dans l'ordre chronologique
  const offsets = SCENARIOS.map((_, i) => (SCENARIOS.length - i) * 3.3 * 24 * HOUR + between(-10, 10) * HOUR);

  for (const [i, s] of SCENARIOS.entries()) {
    const type = types.find((t) => t.code === s.type)!;
    const crit = crits.find((c) => c.code === s.crit)!;
    const machine = s.machine ? machines.find((m) => m.name === s.machine) : undefined;
    const station = machine
      ? stations.find((st) => st.id === machine.workstation_id)
      : s.station
        ? stations.find((st) => st.name === s.station)
        : undefined;
    const creator = ops[i % ops.length];
    const handler = methode[i % methode.length];
    const createdAt = new Date(now - offsets[i]);
    const isOpen = ["nouveau", "pris_en_charge", "en_attente_infos", "en_cours"].includes(s.status);

    // Délais réalistes : critiques traités vite, quelques dépassements
    const takeMinutes = s.crit === "critique" ? between(5, 40) : s.crit === "haute" ? between(20, 180) : between(60, 1500);
    const late = rand() < 0.25;
    const resolveMinutes = Math.round(crit.target_minutes * (late ? 1.2 + rand() : 0.3 + rand() * 0.6));
    const takenAt = s.status === "nouveau" ? null : new Date(createdAt.getTime() + takeMinutes * 60_000);
    const resolvedAt = ["resolu", "cloture"].includes(s.status) ? new Date(createdAt.getTime() + Math.max(resolveMinutes, takeMinutes + 10) * 60_000) : null;
    const closedAt =
      s.status === "cloture"
        ? new Date(resolvedAt!.getTime() + between(2, 48) * HOUR)
        : s.status === "rejete"
          ? new Date(createdAt.getTime() + between(24, 96) * HOUR)
          : null;
    const cause = s.cause ? causes.find((c) => c.label === s.cause) : undefined;

    const { data: ticket, error } = await db
      .from("tickets")
      .insert({
        created_by: creator.id,
        created_by_name: creator.name,
        request_type_id: type.id,
        criticality_id: crit.id,
        workshop_id: station?.workshop_id ?? creator.workshopId,
        workstation_id: station?.id ?? null,
        machine_id: machine?.id ?? null,
        part_reference: s.part ?? null,
        title: s.title,
        description: s.description ?? null,
        started_at: s.description ? new Date(createdAt.getTime() - between(10, 300) * 60_000).toISOString() : null,
        frequency: s.frequency ?? null,
        attempted_actions: s.tried ?? null,
        suggestion_current: s.current ?? null,
        suggestion_proposal: s.proposal ?? null,
        suggestion_gains: s.gains ?? [],
        production_stopped: s.stopped ?? false,
        downtime_minutes: s.downtime ?? 0,
        parts_impacted: s.parts ?? 0,
        parts_scrapped: s.scrapped ?? 0,
        people_impacted: s.people ?? 0,
        status: s.status,
        assigned_to: s.status === "nouveau" ? null : handler.id,
        taken_at: takenAt?.toISOString() ?? null,
        resolved_at: resolvedAt?.toISOString() ?? null,
        closed_at: closedAt?.toISOString() ?? null,
        rejection_reason: s.status === "rejete" ? "Projet déjà prévu dans le plan d'investissement informatique 2027." : null,
        resolution_cause_id: cause?.id ?? null,
        resolution_action: s.action ?? null,
        time_spent_minutes: resolvedAt ? between(20, 240) : null,
        created_at: createdAt.toISOString(),
      })
      .select("id, number")
      .single();
    if (error) throw new Error(`Ticket « ${s.title} » : ${error.message}`);

    // Historique cohérent avec le statut final
    const events: Database["public"]["Tables"]["ticket_events"]["Insert"][] = [];
    if (takenAt) {
      events.push({ ticket_id: ticket.id, actor_id: handler.id, actor_name: handler.name, type: "assigned", data: { assignee_id: handler.id, assignee_name: handler.name }, created_at: takenAt.toISOString() });
      events.push({ ticket_id: ticket.id, actor_id: handler.id, actor_name: handler.name, type: "status_changed", data: { from: "nouveau", to: "pris_en_charge" }, created_at: takenAt.toISOString() });
    }
    const reached = STATUS_FLOW.indexOf(s.status);
    if (takenAt && (reached >= 2 || s.status === "en_attente_infos")) {
      const t = new Date(takenAt.getTime() + 15 * 60_000);
      events.push({ ticket_id: ticket.id, actor_id: handler.id, actor_name: handler.name, type: "status_changed", data: { from: "pris_en_charge", to: s.status === "en_attente_infos" ? "en_attente_infos" : "en_cours" }, created_at: t.toISOString() });
    }
    if (resolvedAt) {
      events.push({ ticket_id: ticket.id, actor_id: handler.id, actor_name: handler.name, type: "resolved", data: { from: "en_cours", to: "resolu", cause: s.cause ?? null, action: s.action ?? null }, created_at: resolvedAt.toISOString() });
    }
    if (s.status === "cloture" && closedAt) {
      events.push({ ticket_id: ticket.id, actor_id: handler.id, actor_name: handler.name, type: "status_changed", data: { from: "resolu", to: "cloture" }, created_at: closedAt.toISOString() });
    }
    if (s.status === "rejete" && closedAt) {
      events.push({ ticket_id: ticket.id, actor_id: handler.id, actor_name: handler.name, type: "rejected", data: { from: "nouveau", to: "rejete", reason: "Projet déjà prévu dans le plan d'investissement informatique 2027." }, created_at: closedAt.toISOString() });
    }
    if (events.length) {
      const { error: evErr } = await db.from("ticket_events").insert(events);
      if (evErr) throw evErr;
    }
    if (s.comment) {
      const at = new Date((takenAt ?? createdAt).getTime() + 30 * 60_000);
      const { error: cErr } = await db.from("ticket_comments").insert({ ticket_id: ticket.id, author_id: handler.id, author_name: handler.name, body: s.comment, created_at: at.toISOString() });
      if (cErr) throw cErr;
    }
    if (isOpen && s.status === "en_attente_infos") {
      // Demande d'infos de démonstration (lien déjà expiré)
      await db.from("info_requests").insert({
        ticket_id: ticket.id,
        token_hash: `demo-${ticket.id}`,
        recipient_email: `maintenance@${DOMAIN}`,
        recipient_name: "Service maintenance",
        message: "Pouvez-vous nous indiquer le délai d'intervention ?",
        requested_by: handler.id,
        requested_by_name: handler.name,
        expires_at: new Date(now - HOUR).toISOString(),
        created_at: new Date((takenAt ?? createdAt).getTime() + 20 * 60_000).toISOString(),
      });
      await db.from("ticket_events").insert({ ticket_id: ticket.id, actor_id: handler.id, actor_name: handler.name, type: "info_requested", data: { email: `maintenance@${DOMAIN}`, name: "Service maintenance" }, created_at: new Date((takenAt ?? createdAt).getTime() + 20 * 60_000).toISOString() });
    }
  }
  console.log(`✔ ${SCENARIOS.length} tickets de démonstration créés`);
}

// ---------------------------------------------------------------------------
async function main() {
  console.log(PROD ? "▶ Initialisation (production)" : "▶ Données de démonstration");

  const admins = parsePeople(process.env.SEED_ADMINS);
  if (admins.length === 0) {
    console.error("✖ SEED_ADMINS est vide. Exemple : SEED_ADMINS=\"Prénom Nom <prenom.nom@domaine.fr>\"");
    process.exit(1);
  }

  if (!PROD) await ensureLayout();

  const adminIds: { id: string; name: string }[] = [];
  for (const a of admins) {
    const id = await ensureUser({ ...a, role: "admin", withPassword: !PROD });
    adminIds.push({ id, name: `${a.first} ${a.last}`.trim() });
  }
  console.log(`✔ Administrateurs : ${admins.map((a) => a.email).join(", ")}`);

  await ensureRecipients();

  if (PROD) {
    console.log("✔ Terminé. Les administrateurs choisissent leur mot de passe via les liens ci-dessus.");
    return;
  }

  const { data: workshops } = await db.from("workshops").select("id, name").order("position");
  const methode: { id: string; name: string }[] = [];
  for (const [i, [first, last]] of METHODE.entries()) {
    const id = await ensureUser({
      first,
      last,
      email: `${slug(first)}.${slug(last)}@${DOMAIN}`,
      role: "methode",
      canManageSettings: i === 0,
      withPassword: true,
    });
    methode.push({ id, name: `${first} ${last}` });
  }
  console.log(`✔ Bureau Méthode : ${METHODE.map(([f, l]) => `${slug(f)}.${slug(l)}@${DOMAIN}`).join(", ")}`);

  const ops: { id: string; name: string; workshopId: string | null }[] = [];
  for (const [i, [first, last]] of OPERATORS.entries()) {
    const workshopId = workshops?.[i % (workshops?.length || 1)]?.id ?? null;
    const id = await ensureUser({ first, last, email: `${slug(first)}.${slug(last)}@${DOMAIN}`, role: "operateur", workshopId, withPassword: true });
    ops.push({ id, name: `${first} ${last}`, workshopId });
  }
  console.log(`✔ 10 opérateurs (ex. ${slug(OPERATORS[0][0])}.${slug(OPERATORS[0][1])}@${DOMAIN})`);

  await ensureContacts();
  await seedTickets(ops, methode);

  console.log(`\nMot de passe de tous les comptes de démonstration : ${PASSWORD}`);
  console.log("⚠ En production, utilisez « npm run seed -- --prod » (aucun mot de passe de démonstration).");
}

main().catch((e) => {
  console.error("✖", e instanceof Error ? e.message : e);
  process.exit(1);
});
