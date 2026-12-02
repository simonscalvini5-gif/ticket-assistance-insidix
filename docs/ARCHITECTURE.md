# Architecture — TDM Assistance

Site interne privé de gestion de tickets pour l'atelier TDM : signalement de problèmes,
demandes d'assistance et suggestions d'amélioration, traitement par le Bureau Méthode,
pilotage par un dashboard.

## 1. Vue d'ensemble

```mermaid
flowchart LR
  subgraph Navigateur["PC · tablette d'atelier · smartphone"]
    UI["Next.js (React 19)<br/>Tailwind · Framer Motion · R3F · Recharts"]
  end
  subgraph Netlify["Netlify (serveur Next.js)"]
    SC["Server Components<br/>(lecture avec la session de l'utilisateur)"]
    SA["Server Actions<br/>(écritures, validation zod)"]
    PX["proxy.ts<br/>(session + redirections)"]
    API["Route handlers<br/>(exports Excel)"]
    MAIL["Module e-mail<br/>(Resend ou SMTP)"]
  end
  subgraph Supabase
    AUTH["Auth<br/>(e-mail + mot de passe)"]
    PG[("PostgreSQL<br/>RLS par rôle<br/>déclencheurs")]
    ST["Storage<br/>(photos / vidéos)"]
  end
  UI -- cookies de session --> PX --> SC
  UI --> SA
  UI -- envoi direct des photos (RLS) --> ST
  SC --> PG
  SA --> PG
  SA --> MAIL --> SMTP[(Resend / SMTP)]
  SA -- clé service (comptes, liens externes) --> AUTH
  API --> PG
```

Principes :

* **La base est la gardienne des règles.** Chaque table a des politiques RLS ; les déclencheurs
  imposent l'auteur des actions, la numérotation, les horodatages et l'historique. Même un appel
  direct à l'API Supabase avec la clé publique ne peut pas contourner les droits.
* **Le serveur Next.js lit et écrit avec la session de l'utilisateur** (clé publique + cookie).
  La clé `service_role` n'est utilisée que pour : créer/supprimer des comptes, générer les liens
  d'invitation, traiter les réponses externes par jeton, et lire les destinataires d'e-mails.
* **Tout est paramétrable depuis le site** (listes, criticités, trame du formulaire, e-mails,
  apparence, dashboard, droits). Aucune adresse ni clé dans le code : `.env` + table de réglages.

## 2. Stack

| Besoin | Choix |
| --- | --- |
| Framework | Next.js 16 (App Router, Server Actions, `proxy.ts`), TypeScript strict |
| Style | Tailwind CSS 4 (jetons de couleur en variables CSS, mode clair/sombre) |
| Animations / 3D | Framer Motion (transitions, cartes inclinables), React Three Fiber (engrenage 3D) |
| Données / auth / fichiers | Supabase (PostgreSQL + RLS, Auth, Storage) via `@supabase/ssr` |
| E-mails | Resend (API HTTP) ou SMTP (nodemailer) — choisi selon les variables d'environnement |
| Graphiques | Recharts |
| Exports | ExcelJS (.xlsx, côté serveur), jsPDF + html-to-image (PDF du dashboard, côté navigateur) |
| Validation | zod (formulaires, actions serveur) |
| Tests | Vitest (unitaires + intégration RLS sur Supabase local) |

## 3. Arborescence

```
src/
  app/
    layout.tsx                 thème, polices, écran de chargement, notifications
    loading.tsx                logo TDM animé + barre de progression
    page.tsx                   redirige selon le rôle
    connexion/                 portail d'accueil + formulaire
    mot-de-passe-oublie/
    reinitialiser-mot-de-passe/  (aussi utilisé pour l'invitation)
    auth/confirm/route.ts      vérification des liens e-mail (jeton haché)
    reponse/[token]/           réponse d'une personne extérieure (sans compte)
    (app)/                     zone authentifiée (en-tête avec logo)
      accueil/                 accueil opérateur
      tickets/nouveau/         assistant de création en 6 étapes
      tickets/[numero]/        détail, historique, actions
      methode/                 espace Bureau Méthode (tous les tickets)
      methode/dashboard/       indicateurs, graphiques, exports
      methode/parametres/      9 sous-rubriques
    api/export/                exports .xlsx
  components/                  ui/ (design system), brand/, tickets/, methode/, dashboard/, settings/
  lib/
    supabase/                  clients navigateur / serveur / admin, types générés
    auth.ts                    utilisateur courant, droits, garde des pages
    email/                     envoi, rendu des modèles, gabarit HTML
    tickets/                   statuts, transitions, chargement
    dashboard/                 calcul des KPI (fonctions pures, testées)
  proxy.ts                     rafraîchit la session, protège toutes les pages
supabase/
  migrations/                  schéma, fonctions, RLS, stockage, données de référence
scripts/seed.ts                comptes + 30 tickets de démonstration
tests/                         unitaires + intégration RLS
```

## 4. Rôles et droits

Trois rôles (`operateur`, `methode`, `admin`) et neuf droits cochables par rôle dans
**Paramètres › Rôles et droits** (table `role_permissions`). Les administrateurs ont toujours tous
les droits. Le droit « Paramètres » peut aussi être accordé individuellement
(`profiles.can_manage_settings`).

| Droit | Opérateur | Bureau Méthode | Admin |
| --- | :-: | :-: | :-: |
| Créer des tickets | ✔ | ✔ | ✔ |
| Voir tous les tickets | | ✔ | ✔ |
| Modifier / traiter | | ✔ | ✔ |
| Assigner | | ✔ | ✔ |
| Clôturer / rejeter | | ✔ | ✔ |
| Supprimer | | | ✔ |
| Voir le dashboard | | ✔ | ✔ |
| Exporter | | ✔ | ✔ |
| Paramètres | | sur autorisation | ✔ |

La fonction SQL `has_permission(code)` est utilisée partout (RLS, déclencheurs, serveur).
Un opérateur voit uniquement ses tickets (ou ceux qui lui sont assignés) ; il peut les commenter et
y ajouter des photos.

## 5. Modèle de données

```mermaid
erDiagram
  profiles ||--o{ tickets : "crée (created_by)"
  profiles ||--o{ tickets : "traite (assigned_to)"
  workshops ||--o{ workstations : contient
  workstations ||--o{ machines : contient
  request_types ||--o{ tickets : type
  criticality_levels ||--o{ tickets : criticité
  workshops ||--o{ tickets : atelier
  workstations ||--o{ tickets : poste
  machines ||--o{ tickets : machine
  resolution_causes ||--o{ tickets : cause
  tickets ||--o{ ticket_events : historique
  tickets ||--o{ ticket_comments : commentaires
  tickets ||--o{ ticket_attachments : "pièces jointes"
  tickets ||--o{ info_requests : "demandes d'infos"
  criticality_levels ||--o{ notification_recipients : filtre
  request_types ||--o{ notification_recipients : filtre
  role_permissions }o--|| permissions : droit
```

| Table | Rôle |
| --- | --- |
| `profiles` | 1 ligne par compte (`auth.users`) : nom, rôle, atelier, actif, droit Paramètres |
| `permissions`, `role_permissions` | catalogue des droits et matrice rôle × droit |
| `workshops`, `workstations`, `machines` | listes hiérarchiques atelier → poste → machine (masquables, ordonnables) |
| `request_types` | types de demande (icône, couleur, « suggestion » ou non) |
| `criticality_levels` | niveaux, couleur, description, **délai cible en minutes** |
| `resolution_causes` | causes proposées à la résolution |
| `form_fields` | trame du formulaire : champs natifs (colonnes du ticket) + champs personnalisés (`tickets.custom_fields`) |
| `tickets` | le ticket : numéro `TDM-AAAA-0001`, localisation, description, impact chiffré, statut, échéance, résolution |
| `ticket_counters` | compteur annuel pour la numérotation |
| `ticket_events` | journal « qui a fait quoi et quand » (créé par déclencheurs) |
| `ticket_comments` | commentaires internes et réponses externes |
| `ticket_attachments` | métadonnées des photos/vidéos (fichiers dans Storage) |
| `info_requests` | demandes d'infos externes : **empreinte SHA-256** du jeton, expiration, nombre d'utilisations |
| `contacts` | carnet (interne, fournisseur, maintenance) |
| `notification_recipients` | destinataires automatiques, filtrables par criticité / type |
| `email_templates` | objet + texte de chaque e-mail, activable/désactivable |
| `app_settings` | apparence, dashboard (KPI, graphiques, objectifs), réglages généraux |
| `audit_log` | journal des modifications de paramètres et de comptes |

### Cycle de vie d'un ticket

```mermaid
stateDiagram-v2
  [*] --> Nouveau
  Nouveau --> PrisEnCharge: Prendre en charge
  PrisEnCharge --> EnCours
  PrisEnCharge --> EnAttenteInfos: Demander des infos
  EnCours --> EnAttenteInfos: Demander des infos
  EnAttenteInfos --> EnCours: réponse reçue (automatique)
  EnCours --> Resolu: cause + action + temps passé
  Resolu --> Cloture
  Resolu --> EnCours: réouverture
  Nouveau --> Rejete: motif obligatoire
  PrisEnCharge --> Rejete
  EnCours --> Rejete
  Cloture --> EnCours: réouverture
  Rejete --> EnCours: réouverture
```

Automatismes en base (déclencheurs) :

* numéro `TDM-AAAA-0001` (préfixe paramétrable), créateur et statut « Nouveau » imposés ;
* échéance = création + délai cible de la criticité (recalculée si la criticité change) ;
* `taken_at` au premier passage hors « Nouveau », `resolved_at`, `closed_at` ;
* historique de chaque changement (statut, assignation, contenu, archivage) avec l'auteur.

### Indicateurs (dashboard)

| KPI | Calcul |
| --- | --- |
| Tickets ouverts | statut ∈ {Nouveau, Pris en charge, En attente d'infos, En cours} |
| Critiques en cours | ouverts de criticité la plus haute |
| Délai moyen de prise en charge | moyenne(`taken_at` − `created_at`) |
| Délai moyen de résolution | moyenne(`resolved_at` − `created_at`) |
| % respect des délais cibles | résolus avec `resolved_at` ≤ `due_at` / résolus |
| Temps d'arrêt cumulé | somme(`downtime_minutes`) |

## 6. E-mails

| Événement | Destinataires | Modèle |
| --- | --- | --- |
| Création de ticket | destinataires automatiques (filtrés par criticité/type) | `ticket_created` — objet `[CRITIQUE] TDM-2026-0042 – Panne presse 3`, photos jointes |
| Changement de statut | créateur | `status_changed` |
| Nouveau commentaire | créateur (si ce n'est pas lui l'auteur) | `comment_added` |
| Demander des infos | personne choisie (sans compte) | `info_request` + lien `/reponse/<jeton>` |
| Réponse reçue | demandeur | `info_received` |
| Transférer | personne choisie | `forward` (ticket complet + photos) |
| Création de compte | nouvel utilisateur | `invitation` |
| Mot de passe oublié / réinitialisation | utilisateur | `password_reset` |

Lien de réponse externe : jeton aléatoire de 32 octets envoyé par e-mail ; seule son empreinte
SHA-256 est stockée ; validité (7 jours) et nombre d'utilisations (3) paramétrables.
La réponse est enregistrée par la fonction SQL `submit_info_response` (une seule transaction :
commentaire, historique, retour du statut à « En cours »).

## 7. Pages

| # | Page | Route | Accès |
| - | --- | --- | --- |
| 1 | Chargement (logo animé) | `loading.tsx` + écran de démarrage | tous |
| 2 | Portail / connexion | `/connexion`, `/mot-de-passe-oublie`, `/reinitialiser-mot-de-passe` | public |
| 3 | Accueil opérateur | `/accueil` | connecté |
| 4 | Création de ticket | `/tickets/nouveau` | droit « créer » |
| 5 | Détail d'un ticket | `/tickets/TDM-2026-0042` | créateur, assigné, Bureau Méthode |
| 6 | Espace Bureau Méthode | `/methode` | « voir tous les tickets » |
| 7 | Dashboard | `/methode/dashboard` | « voir le dashboard » |
| 8 | Paramètres / administration | `/methode/parametres/*` | « Paramètres » |
| – | Réponse externe | `/reponse/<jeton>` | lien sécurisé |

Création en « 3 clics » : bouton **Créer un ticket** → carte **type** → carte **criticité**
(chaque carte passe automatiquement à l'étape suivante). La localisation est préremplie avec
l'atelier de l'opérateur et le dernier poste utilisé ; seules la saisie du titre et du constat
restent ; l'impact et les photos sont facultatifs.

## 8. Points ouverts

* **Fichier Excel du dashboard** : non fourni. Le dashboard reprend les indicateurs listés dans
  le cahier des charges ; la structure de l'export (.xlsx) sera alignée sur le fichier dès réception.
* **Logo** : `public/logo-tdm.png` est un logo provisoire à remplacer par le fichier officiel
  (ou à téléverser dans Paramètres › Apparence).
