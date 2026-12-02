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
  if (existing) {
    // En production, relancer le script redonne un lien neuf si l'ancien a expiré.
    if (!p.withPassword) await printPasswordLink(p.email);
    return existing.id;
  }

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

  if (!p.withPassword) await printPasswordLink(p.email);
  return data.user.id;
}

async function printPasswordLink(email: string) {
  const { data: link } = await db.auth.admin.generateLink({ type: "recovery", email });
  const hashed = link?.properties?.hashed_token;
  if (hashed) {
    console.log(
      `   ↳ Lien pour choisir le mot de passe de ${email} (usage unique, durée fixée par Supabase) :\n     ${APP_URL}/auth/confirm?token_hash=${hashed}&type=recovery&next=/reinitialiser-mot-de-passe`,
    );
  }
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
const LAYOUT: { workshop: string; stations: string[] }[] = [
  { workshop: "Montage mécanique", stations: ["Montage axes", "Châssis & capotage"] },
  { workshop: "Intégration optique", stations: ["Banc optique", "Montage FOVs"] },
  { workshop: "Enceinte thermique", stations: ["Intégration enceinte"] },
  { workshop: "Électrique & câblage", stations: ["Armoire électrique", "Câblage"] },
  { workshop: "Tests & calibration", stations: ["Banc de calibration", "Contrôle final"] },
  { workshop: "Logistique", stations: ["Réception", "Expédition"] },
];

/** Machines TDM (liste « Machines » du classeur Indicateurs Méthodes) : communes à tous les postes. */
const MACHINES = ["CP2", "Machine B", "Machine C", "Machine D", "Machine E", "Machine F"];

async function ensureLayout() {
  const { count } = await db.from("workshops").select("id", { count: "exact", head: true });
  if ((count ?? 0) === 0) {
    for (const [wi, w] of LAYOUT.entries()) {
      const { data: ws, error } = await db.from("workshops").insert({ name: w.workshop, position: wi + 1 }).select("id").single();
      if (error) throw error;
      const { error: e2 } = await db.from("workstations").insert(w.stations.map((name, si) => ({ name, workshop_id: ws.id, position: si + 1 })));
      if (e2) throw e2;
    }
    console.log("✔ Ateliers et postes créés");
  }
  const { data: existing } = await db.from("machines").select("name");
  const known = new Set((existing ?? []).map((m) => m.name));
  const missing = MACHINES.filter((m) => !known.has(m));
  if (missing.length) {
    const { error } = await db.from("machines").insert(missing.map((name, i) => ({ name, position: known.size + i + 1 })));
    if (error) throw error;
    console.log(`✔ Machines : ${MACHINES.join(", ")}`);
  }
}

async function ensureContacts() {
  const { count } = await db.from("contacts").select("id", { count: "exact", head: true });
  if ((count ?? 0) > 0) return;
  const { error } = await db.from("contacts").insert([
    { name: "Bureau d'études", email: `be@${DOMAIN}`, category: "interne", organization: "Insidix" },
    { name: "Service maintenance", email: `maintenance@${DOMAIN}`, category: "maintenance", organization: "Insidix" },
    { name: "Responsable qualité", email: `qualite@${DOMAIN}`, category: "interne", organization: "Insidix" },
    { name: "Achats", email: `achats@${DOMAIN}`, category: "interne", organization: "Insidix" },
    { name: "Visserie Pro – service client", email: `contact@visseriepro.${DOMAIN}`, category: "fournisseur", organization: "Visserie Pro" },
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
  version?: string;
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
  { type: "qualite", crit: "critique", machine: "CP2", version: "A", station: "Châssis & capotage", title: "Vis CHC au lieu de BHC sur le capotage CP2", description: "La nomenclature appelle des vis CHC M4x10 alors que le capot impose des BHC : impossible de refermer le capotage.", tried: "Montage provisoire avec les BHC du stock tampon.", frequency: "premiere_fois", stopped: true, downtime: 120, parts: 1, people: 2, part: "OF-26-0412", status: "cloture", cause: "Nomenclature", action: "Nomenclature corrigée (BHC M4x10) et vue Composer mise à jour.", comment: "Vérifier les autres capots de la série." },
  { type: "assistance", crit: "haute", machine: "CP2", version: "A", station: "Montage FOVs", title: "Montage FOVs : aide pour l'alignement", description: "Les deux FOVs ne sont pas alignés après serrage, l'image se décale au test.", frequency: "premiere_fois", stopped: true, downtime: 90, people: 1, status: "resolu", cause: "Méthode / process", action: "Démonstration au poste et ajout d'une étape de pré-serrage dans la gamme." },
  { type: "process", crit: "moyenne", machine: "CP2", version: "A", station: "Montage axes", title: "Gamme axe caméra : étape de graissage manquante", description: "La gamme passe directement du montage du chariot au capotage, sans graissage de la vis à billes.", frequency: "permanent", people: 2, status: "en_cours", comment: "Mise à jour de la gamme en cours avec le BE." },
  { type: "outillage", crit: "haute", station: "Montage axes", title: "Clé dynamométrique hors étalonnage", description: "L'étiquette d'étalonnage de la clé 2-10 N·m est périmée depuis 3 semaines.", frequency: "premiere_fois", people: 3, status: "cloture", cause: "Outillage", action: "Clé remplacée, étalonnage planifié dans la GMAO." },
  { type: "informatique", crit: "moyenne", machine: "CP2", version: "A", station: "Intégration enceinte", title: "Composer : vue éclatée de l'enceinte non à jour", description: "La vue éclatée SOLIDWORKS Composer montre l'ancien support de ventilateur.", frequency: "recurrent", people: 1, status: "resolu", cause: "Logiciel / informatique", action: "Publication Composer régénérée depuis la maquette à jour." },
  { type: "securite", crit: "critique", station: "Châssis & capotage", title: "Élingue du palan abîmée", description: "Fils coupés sur l'élingue utilisée pour poser le châssis.", frequency: "premiere_fois", stopped: true, downtime: 45, people: 2, status: "cloture", cause: "Outillage", action: "Élingue mise au rebut, contrôle des accessoires de levage." },
  { type: "panne_machine", crit: "haute", machine: "Machine B", version: "V2", station: "Banc de calibration", title: "Banc de calibration : capteur 3D ne répond plus", description: "Le capteur 3D n'est plus détecté par le logiciel de calibration.", tried: "Redémarrage du PC et du banc.", frequency: "premiere_fois", stopped: true, downtime: 180, people: 2, status: "resolu", cause: "Réglage / paramétrage", action: "Adresse IP du capteur reconfigurée." },
  { type: "qualite", crit: "moyenne", station: "Réception", title: "Rayures sur capots peints à réception", description: "3 capots sur 10 présentent des rayures, emballage insuffisant.", frequency: "occasionnel", parts: 10, scrapped: 3, status: "en_attente_infos", comment: "Photos envoyées au fournisseur." },
  { type: "suggestion", crit: "basse", station: "Montage axes", title: "Kit de visserie préparé par machine", current: "Chaque monteur prélève la visserie dans les bacs au fil du montage.", proposal: "Préparer un kit de visserie par machine et par sous-ensemble à partir de la nomenclature.", gains: ["temps", "qualite"], status: "cloture", action: "Kits préparés par la logistique depuis septembre." },
  { type: "suggestion", crit: "basse", station: "Montage FOVs", title: "Écran au poste FOVs pour afficher la gamme", current: "La gamme est imprimée et souvent dans une ancienne version.", proposal: "Un écran au poste affichant la gamme et la vue Composer à jour.", gains: ["qualite", "temps"], status: "en_cours" },
  { type: "panne_machine", crit: "critique", machine: "CP2", version: "A", station: "Banc de calibration", title: "Enceinte thermique : régulation en défaut au test", description: "La température dépasse la consigne de 8 °C pendant le cycle de test.", tried: "Vérification des sondes.", frequency: "premiere_fois", stopped: true, downtime: 240, people: 2, status: "en_attente_infos", comment: "En attente du retour du fournisseur de régulateur." },
  { type: "qualite", crit: "haute", machine: "Machine C", version: "A", station: "Câblage", title: "Câble capteur 3D trop court", description: "Le câble de 1,5 m de la nomenclature ne permet pas d'atteindre l'armoire.", frequency: "recurrent", parts: 4, scrapped: 4, status: "cloture", cause: "Nomenclature", action: "Référence remplacée par un câble de 2 m." },
  { type: "process", crit: "moyenne", machine: "CP2", version: "A", station: "Intégration enceinte", title: "Ordre de montage enceinte / capotage à inverser", description: "Le capotage gêne l'accès aux vis de l'enceinte : il faut démonter puis remonter.", frequency: "permanent", downtime: 30, people: 1, status: "pris_en_charge" },
  { type: "informatique", crit: "basse", station: "Réception", title: "Accès à l'ERP pour l'intérimaire", description: "Le nouvel intérimaire n'a pas de compte pour saisir les réceptions.", people: 1, status: "nouveau" },
  { type: "outillage", crit: "moyenne", station: "Châssis & capotage", title: "Gabarit de perçage des capots usé", description: "Les trous de fixation sont décalés de 0,5 mm.", frequency: "recurrent", parts: 6, scrapped: 2, status: "nouveau" },
  { type: "assistance", crit: "moyenne", machine: "Machine B", version: "V2", station: "Banc optique", title: "Interprétation de la tolérance du support projecteur", description: "La cote 42 ± 0,05 n'indique pas la référence de mesure.", status: "resolu", cause: "Plan / cotation", action: "Plan repris par le BE (indice C) avec la référence A." },
  { type: "securite", crit: "haute", station: "Armoire électrique", title: "Armoire électrique laissée ouverte sous tension", description: "Porte de l'armoire ouverte en fin de poste avec l'alimentation active.", frequency: "occasionnel", people: 4, status: "cloture", cause: "Méthode / process", action: "Consigne affichée et ajout d'un point de contrôle en fin de poste." },
  { type: "suggestion", crit: "basse", station: "Intégration enceinte", title: "Chariot dédié pour l'enceinte thermique", current: "L'enceinte est déplacée à deux personnes entre les postes.", proposal: "Un chariot à hauteur réglable dédié à l'enceinte.", gains: ["securite", "temps"], status: "nouveau" },
  { type: "panne_machine", crit: "moyenne", station: "Montage axes", title: "Visseuse électrique : batterie HS", description: "La batterie ne tient plus la charge plus de 20 minutes.", frequency: "recurrent", downtime: 15, people: 1, status: "resolu", cause: "Outillage", action: "Deux batteries neuves commandées et livrées." },
  { type: "qualite", crit: "critique", machine: "Machine C", version: "V2", station: "Contrôle final", title: "Défaut de planéité du plateau de mesure", description: "Planéité mesurée à 35 µm pour 20 µm demandés.", frequency: "premiere_fois", stopped: true, downtime: 300, parts: 1, people: 2, status: "en_cours", comment: "Plateau renvoyé au fournisseur pour rectification." },
  { type: "process", crit: "haute", machine: "Machine D", version: "V2", station: "Armoire électrique", title: "Gamme de câblage : schéma à l'indice B", description: "La gamme renvoie au schéma indice B alors que l'armoire est à l'indice C.", frequency: "permanent", people: 2, status: "en_cours" },
  { type: "informatique", crit: "haute", station: "Banc de calibration", title: "Logiciel de calibration : licence expirée", description: "Message de licence au démarrage, calibration impossible.", stopped: true, downtime: 120, people: 2, status: "cloture", cause: "Logiciel / informatique", action: "Licence renouvelée et date d'échéance ajoutée au planning." },
  { type: "assistance", crit: "basse", machine: "Machine B", version: "V2", station: "Montage axes", title: "Formation sur les nouveautés de la version V2", description: "Deux monteurs n'ont jamais monté de V2.", people: 2, status: "cloture", cause: "Formation", action: "Formation de 2 h réalisée par le Bureau Méthode." },
  { type: "suggestion", crit: "basse", station: "Réception", title: "Étiquettes code-barres sur les bacs de visserie", current: "Les références sont écrites à la main sur les bacs.", proposal: "Étiquettes code-barres imprimées depuis l'ERP.", gains: ["qualite"], status: "rejete" },
  { type: "outillage", crit: "haute", station: "Montage FOVs", title: "Clé Allen 2,5 mm manquante sur le chariot", description: "Clé introuvable : montage des FOVs bloqué.", stopped: true, downtime: 25, people: 1, status: "resolu", cause: "Outillage", action: "Clé remplacée et shadow board installé." },
  { type: "panne_machine", crit: "haute", machine: "CP2", version: "A", station: "Banc optique", title: "Projecteur : image floue après montage", description: "Le projecteur ne fait plus la mise au point sur toute la zone de mesure.", frequency: "premiere_fois", stopped: true, downtime: 60, people: 1, status: "en_cours" },
  { type: "process", crit: "basse", machine: "Machine E", version: "V3", station: "Montage axes", title: "Doublon de référence dans la nomenclature V3", description: "La même vis apparaît deux fois avec des quantités différentes.", status: "nouveau" },
  { type: "qualite", crit: "haute", machine: "Machine D", version: "V2", station: "Câblage", title: "Connecteur M12 non conforme", description: "Le détrompage du connecteur livré ne correspond pas au plan.", frequency: "premiere_fois", parts: 12, scrapped: 12, status: "pris_en_charge" },
  { type: "securite", crit: "moyenne", station: "Câblage", title: "Éclairage insuffisant au poste câblage", description: "Difficile de lire les repères des fils en fin de journée.", frequency: "permanent", people: 2, status: "nouveau" },
  { type: "assistance", crit: "moyenne", machine: "CP2", version: "A", station: "Intégration enceinte", title: "Mise à jour de la gamme après modification BE", description: "Le BE a modifié la fixation de l'enceinte : la gamme doit suivre.", status: "nouveau" },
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

  const { data: refs } = await db.from("ref_items").select("id, list, label");
  const versions = (refs ?? []).filter((r) => r.list === "version");
  const services = (refs ?? []).filter((r) => r.list === "service");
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
    const station = s.station ? stations.find((st) => st.name === s.station) : undefined;
    const version = s.version ? versions.find((v) => v.label === s.version) : undefined;
    const service = services.find((v) => v.label === (s.type === "qualite" ? "Qualité" : s.station === "Réception" ? "Logistique" : "Production"));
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
        version_id: version?.id ?? null,
        requesting_service_id: service?.id ?? null,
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
        rejection_reason: s.status === "rejete" ? "Déjà prévu dans le projet ERP 2027 (étiquetage automatique des emplacements)." : null,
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
      events.push({ ticket_id: ticket.id, actor_id: handler.id, actor_name: handler.name, type: "rejected", data: { from: "nouveau", to: "rejete", reason: "Déjà prévu dans le projet ERP 2027 (étiquetage automatique des emplacements)." }, created_at: closedAt.toISOString() });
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
        recipient_email: `be@${DOMAIN}`,
        recipient_name: "Bureau d'études",
        message: "Pouvez-vous nous confirmer la référence à utiliser ?",
        requested_by: handler.id,
        requested_by_name: handler.name,
        expires_at: new Date(now - HOUR).toISOString(),
        created_at: new Date((takenAt ?? createdAt).getTime() + 20 * 60_000).toISOString(),
      });
      await db.from("ticket_events").insert({ ticket_id: ticket.id, actor_id: handler.id, actor_name: handler.name, type: "info_requested", data: { email: `be@${DOMAIN}`, name: "Bureau d'études" }, created_at: new Date((takenAt ?? createdAt).getTime() + 20 * 60_000).toISOString() });
    }
  }
  console.log(`✔ ${SCENARIOS.length} tickets de démonstration créés`);
}

// ---------------------------------------------------------------------------
// Indicateurs : quelques non-conformités et demandes de démonstration
// (les documents et contrôles viennent du classeur Excel : npm run import:excel)
// ---------------------------------------------------------------------------
async function seedIndicators() {
  const { count } = await db.from("nonconformities").select("id", { count: "exact", head: true });
  if ((count ?? 0) > 0) return;
  const [{ data: machines }, { data: refs }, { data: tickets }] = await Promise.all([
    db.from("machines").select("id, name"),
    db.from("ref_items").select("id, list, label"),
    db.from("tickets").select("id, number, title"),
  ]);
  const m = (name: string) => machines!.find((x) => x.name === name)!.id;
  const r = (list: string, label: string) => refs!.find((x) => x.list === list && x.label === label)?.id ?? null;
  const t = (title: string) => tickets!.find((x) => x.title === title)?.id ?? null;
  const year = new Date().getFullYear();
  const d = (month: number, day: number) => `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  const ncs = [
    { machine: "CP2", version: "A", cause: "Nomenclature", origin: "Production", description: "Vis CHC au lieu de BHC sur le capotage", created: d(8, 18), closed: d(8, 29), action: "Nomenclature corrigée", ticket: "Vis CHC au lieu de BHC sur le capotage CP2" },
    { machine: "Machine C", version: "A", cause: "Nomenclature", origin: "Production", description: "Câble capteur 3D trop court", created: d(9, 2), closed: d(9, 19), action: "Référence de câble remplacée", ticket: "Câble capteur 3D trop court" },
    { machine: "CP2", version: "A", cause: "Gamme de montage", origin: "Production", description: "Étape de graissage absente de la gamme axe caméra", created: d(9, 15), closed: d(10, 6), action: "Gamme mise à jour" },
    { machine: "Machine B", version: "V2", cause: "Plan / cotation", origin: "Audit interne", description: "Tolérance du support projecteur sans référence", created: d(9, 24), closed: d(10, 14), action: "Plan indice C" },
    { machine: "Machine D", version: "V2", cause: "Méthode / process", origin: "Client", description: "Schéma d'armoire à l'indice B livré avec la machine", created: d(10, 3), closed: d(11, 12), action: "Dossier client remplacé" },
    { machine: "Machine C", version: "V2", cause: "Outillage", origin: "Contrôle réception", description: "Plateau de mesure hors planéité", created: d(10, 21), closed: null, action: "Retour fournisseur en cours", ticket: "Défaut de planéité du plateau de mesure" },
    { machine: "Machine D", version: "V2", cause: "Nomenclature", origin: "Fournisseur", description: "Connecteur M12 au mauvais détrompage", created: d(11, 4), closed: d(11, 20), action: "Référence fournisseur corrigée", ticket: "Connecteur M12 non conforme" },
    { machine: "CP2", version: "A", cause: "Gamme de montage", origin: "Production", description: "Ordre de montage enceinte / capotage", created: d(11, 13), closed: null, action: "Analyse en cours" },
    { machine: "Machine E", version: "V3", cause: "Nomenclature", origin: "Production", description: "Doublon de référence dans la nomenclature V3", created: d(11, 25), closed: null, action: "" },
  ];
  const { error } = await db.from("nonconformities").insert(
    ncs.map((n) => ({
      machine_id: m(n.machine),
      version_id: r("version", n.version),
      cause_id: r("nc_cause", n.cause),
      origin_id: r("nc_origin", n.origin),
      description: n.description,
      created_on: n.created,
      closed_on: n.closed,
      action: n.action || null,
      ticket_id: n.ticket ? t(n.ticket) : null,
    })),
  );
  if (error) throw error;
  const { error: e2 } = await db.from("method_requests").insert([
    { number: "DEM-001", requested_on: d(10, 1), service_id: r("service", "Achats"), subject: "Liste des pièces à approvisionner pour 3 CP2", closed_on: d(10, 6) },
    { number: "DEM-002", requested_on: d(10, 20), service_id: r("service", "Qualité"), subject: "Plan de contrôle du plateau de mesure", closed_on: d(11, 3) },
    { number: "DEM-003", requested_on: d(11, 17), service_id: r("service", "Bureau d'études"), subject: "Revue de la gamme V3 avant lancement", closed_on: null },
  ]);
  if (e2) throw e2;
  console.log(`✔ ${ncs.length} non-conformités et 3 demandes de démonstration`);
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
  await seedIndicators();

  const excelArg = process.argv.indexOf("--excel");
  if (excelArg > 0 && process.argv[excelArg + 1]) {
    const { importExcelFile } = await import("./import-excel");
    await importExcelFile(db, process.argv[excelArg + 1], { replace: false, importSettings: true });
  }

  console.log(`\nMot de passe de tous les comptes de démonstration : ${PASSWORD}`);
  console.log("⚠ En production, utilisez « npm run seed -- --prod » (aucun mot de passe de démonstration).");
}

main().catch((e) => {
  console.error("✖", e instanceof Error ? e.message : e);
  process.exit(1);
});
