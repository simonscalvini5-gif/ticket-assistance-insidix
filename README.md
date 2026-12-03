# TDM Assistance — gestion des tickets de l'atelier

Site interne privé pour l'entreprise TDM : les opérateurs signalent un problème, demandent de
l'aide ou proposent une amélioration en moins de 2 minutes ; le Bureau Méthode traite les tickets,
pilote l'atelier avec un dashboard et règle tout le site depuis la rubrique **Paramètres**.

> Architecture détaillée, modèle de données et règles de sécurité : [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).

## Sommaire

1. [Fonctionnalités](#1-fonctionnalités)
2. [Stack technique](#2-stack-technique)
3. [Installation en local](#3-installation-en-local)
4. [Variables d'environnement](#4-variables-denvironnement)
5. [Comptes](#5-comptes)
6. [Déploiement (Supabase + Netlify)](#6-déploiement-supabase--netlify)
7. [E-mails](#7-e-mails)
8. [Tests et qualité](#8-tests-et-qualité)
9. [Sécurité](#9-sécurité)
10. [Maintenance et personnalisation](#10-maintenance-et-personnalisation)
11. [Dépannage](#11-dépannage)

---

## 1. Fonctionnalités

| Page | Contenu |
| --- | --- |
| **Chargement** | Logo TDM sur fond uni, filet de progression et libellé technique ; au lancement et pendant les transitions longues |
| **Connexion** `/connexion` | Plein écran en dégradé bleu, carte centrée avec le logo, le nom du site et le message de bienvenue, e-mail + mot de passe, « mot de passe oublié » |
| **Accueil opérateur** `/accueil` | Une rubrique carrée par type de demande (un toucher ouvre l'assistant), « Mes tickets » (en cours / terminés) avec statut, délai et barre d'avancement. Menu du haut réduit à **Tickets · Découpe** pour les opérateurs, sans bouton superflu |
| **Création** `/tickets/nouveau` | Assistant en 6 étapes : type → criticité → localisation → description → impact → photos et récapitulatif. Cartes cliquables géantes (gants, tablettes), passage automatique à l'étape suivante, atelier prérempli, brouillon sauvegardé, photo/vidéo directe depuis la tablette ou le téléphone |
| **Détail** `/tickets/TDM-2026-0042` | Informations, impact, délais, résolution, photos (galerie), historique complet et commentaires ; pour le Bureau Méthode : statut, résolution (cause, action, temps passé, date), rejet motivé, assignation, modification, **Demander des infos**, **Transférer** |
| **Réponse externe** `/reponse/<jeton>` | Page sans compte ouverte depuis l'e-mail : la réponse s'ajoute à l'historique et le ticket repasse « En cours » |
| **Menu du haut** | **Tickets · Découpe** pour les opérateurs ; **Tickets · Découpe · Paramètres** pour le Bureau Méthode et les administrateurs. Dans Tickets et dans Découpe, des onglets en plus apparaissent selon les droits |
| **Bureau Méthode** `/methode` | Onglets **Tickets · Dashboard · Indicateurs**. Tous les tickets : recherche, filtres (statut, criticité, catégorie, atelier, poste, machine, personne, dates, retard, archives), tri, assignation directe, export Excel |
| **Dashboard** `/methode/dashboard` | KPI (ouverts, critiques, délai de prise en charge, délai de résolution, % de respect des délais, temps d'arrêt…), graphiques (évolution, catégories, criticité, postes/machines, top 5 récurrents, suggestions proposées vs réalisées…), filtres période/atelier/catégorie/criticité, exports **Excel** et **PDF** |
| **Paramètres** `/methode/parametres` | Tous les réglages au même endroit, en trois groupes. **Général** : utilisateurs, rôles et droits, apparence, données (export complet, archivage, journal des actions). **Tickets** : listes de l'atelier, criticité et délais, formulaire de ticket, e-mails et notifications, dashboard, indicateurs. **Découpe** : coupe et sections, machines à découper, fournisseurs et bons. Le Bureau Méthode sans le droit « Paramètres » ne voit que le groupe Découpe |
| **Découpe – atelier** `/decoupe/goulottes` et `/decoupe/profiles` | Ouvert à tous, opérateurs compris. Deux ateliers bien séparés, **Goulottes** et **Profilés** (onglets ; le site rouvre le dernier utilisé). Dans chacun, seules ses sections et les pièces de sa famille : choisir une machine (ou des longueurs libres), le site calcule le plan de coupe le plus économe en reprenant d'abord les chutes numérotées, puis retire du stock les barres et chutes utilisées et numérote les restes à garder. Erreur de coupe, plan imprimable, guide pas à pas |
| **Découpe – onglets méthode** `/decoupe/appro`, `/planning`, `/stock`, `/historique` | Onglets en plus pour le Bureau Méthode et les administrateurs. **Appro** (besoin calculé, un bon par fournisseur, réception = entrée en stock, alertes stock bas et retards), **Planning** des machines, **Stock** (barres, chutes, inventaire en lot), **Historique** (avec annulation), bons imprimables en PDF. Les anciennes adresses `/decoupe/methode/...` redirigent vers les nouvelles |

Statuts : Nouveau → Pris en charge → En attente d'infos → En cours → Résolu → Clôturé (ou Rejeté avec motif).
Numérotation automatique : `TDM-AAAA-0001` (préfixe réglable).

Le site est en français, responsive (PC, tablette d'atelier, smartphone), en mode clair et sombre.

**Charte visuelle TDM by Insidix** (même famille que l'outil Goulottes) : en-tête blanc avec navigation soulignée en jaune, bandeau bleu en dégradé avec fond « réseau » animé, cartes blanches arrondies à ombre douce qui se soulèvent au survol, titres de section en capitales soulignés de jaune, boutons en dégradé marine, pied de page bleu nuit. Police Barlow (texte) et Barlow Semi Condensed (titres, chiffres, étiquettes). Mode sombre bleu nuit. Les jetons de couleur sont dans `src/app/globals.css` ; la couleur principale reste réglable dans Paramètres › Apparence.

## 2. Stack technique

- **Next.js 16** (App Router, Server Actions, `proxy.ts`) + **TypeScript** + **Tailwind CSS 4**, hébergé sur **Netlify**
- **Supabase** : authentification, PostgreSQL avec **RLS par rôle**, stockage des photos
- **Resend** (API) ou **SMTP** pour les e-mails
- **Framer Motion** (transitions)
- **Recharts** (graphiques), **ExcelJS** (exports .xlsx), **jsPDF** (export PDF)
- **Vitest** (tests unitaires et tests d'intégration de la sécurité)

## 3. Installation en local

Prérequis : **Node.js 20.9+** et **Docker** (pour la base Supabase locale).

```bash
git clone <url-du-depot> tdm-tickets && cd tdm-tickets
npm install

# 1. Base de données locale (PostgreSQL, Auth, Storage, boîte mail de test)
npx supabase start          # applique automatiquement les migrations de supabase/migrations
npx supabase status         # affiche l'URL et les clés à recopier

# 2. Configuration
cp .env.example .env.local  # puis renseignez les clés affichées par « supabase status »

# 3. Données de démonstration (14 comptes, 30 tickets)
npm run seed

# 4. Lancement
npm run dev                 # http://localhost:3000
```

En local, les e-mails sont capturés par **Mailpit** : http://127.0.0.1:54324
(dans `.env.local` : `SMTP_HOST=127.0.0.1`, `SMTP_PORT=54325`, `SMTP_SECURE=false`).

Repartir de zéro : `npx supabase db reset && npm run seed`.

## 4. Variables d'environnement

Toutes les adresses et clés sont dans `.env.local` (local) ou dans les variables du site Netlify
(production) — **jamais dans le code**. Modèle complet : [`.env.example`](.env.example).

| Variable | Obligatoire | Rôle |
| --- | :-: | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | ✔ | URL du projet Supabase |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | ✔ | Clé publique (anon) — les droits sont contrôlés par la RLS |
| `SUPABASE_SERVICE_ROLE_KEY` | ✔ | Clé secrète, **côté serveur uniquement** (comptes, liens de réponse, envoi d'e-mails) |
| `NEXT_PUBLIC_APP_URL` | ✔ | URL publique du site (liens dans les e-mails), ex. l'adresse Netlify |
| `EMAIL_FROM` | ✔ | Expéditeur, ex. `TDM Assistance <tickets@votre-domaine.fr>` |
| `RESEND_API_KEY` | ✔* | Clé Resend (prioritaire si renseignée) |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASSWORD` | ✔* | Serveur SMTP (si pas de Resend) |
| `DEFAULT_NOTIFICATION_RECIPIENTS` | | Destinataires initiaux des nouveaux tickets (séparés par des virgules) ; modifiables ensuite dans Paramètres › E-mails |
| `SEED_ADMINS` | seed | Administrateurs créés par `npm run seed`, ex. `Prénom Nom <prenom.nom@votre-domaine.fr>, Autre Admin <autre.admin@votre-domaine.fr>` (les deux administrateurs du cahier des charges) |
| `SEED_TEST_EMAIL_DOMAIN`, `SEED_DEFAULT_PASSWORD` | seed | Comptes de démonstration uniquement |

\* Resend **ou** SMTP. Sans aucun des deux, les e-mails sont simplement affichés dans la console du serveur.

## 5. Comptes

Il n'y a **aucune inscription publique** : les comptes sont créés par un administrateur
(ou une personne du Bureau Méthode ayant le droit « Paramètres »).

### Créer un compte (usage normal)

**Paramètres › Utilisateurs › Ajouter un compte** : nom, prénom, e-mail, rôle, atelier.
La personne reçoit un e-mail d'invitation et choisit son mot de passe (lien valable 24 h).
Depuis la même page : modifier, changer le rôle, désactiver/réactiver, supprimer (confirmation
obligatoire ; ses tickets restent dans l'historique), envoyer un lien de réinitialisation.
Il est impossible de supprimer ou de rétrograder le dernier administrateur.

**Espace Méthode réservé.** Tout ce qui se trouve sous `/methode` (tickets de tous, dashboards,
indicateurs, exports, paramètres) et les onglets Appro, Planning, Stock et Historique de la découpe
sont réservés au **Bureau Méthode** et aux **administrateurs**.
Un opérateur crée des tickets, suit uniquement les siens et utilise les ateliers de découpe
(Goulottes et Profilés). La matrice des
rôles ne permet pas de lui accorder un autre droit (règle imposée par le site et par la base).

### Premiers administrateurs (production)

```bash
npm run seed -- --prod
```

Crée uniquement les administrateurs de `SEED_ADMINS` **sans mot de passe** et affiche pour chacun un
lien pour choisir le mot de passe, ainsi que les destinataires automatiques par défaut. Un lien expiré ?
Relancez simplement la commande : elle ne recrée rien et affiche un lien neuf pour chaque administrateur.

### Comptes de démonstration (`npm run seed`)

Mot de passe commun : valeur de `SEED_DEFAULT_PASSWORD` (par défaut `Tdm-Demo-2026!`).

| Rôle | Comptes |
| --- | --- |
| Administrateurs | ceux de `SEED_ADMINS` (Simon Scalvini, Morgan Depontieux) |
| Bureau Méthode | `claire.dubois@example.com` (avec le droit « Paramètres »), `karim.benali@example.com` |
| Opérateurs | `julien.martin@`, `sophie.bernard@`, `thomas.petit@`, `camille.robert@`, `nicolas.richard@`, `laura.durand@`, `mehdi.lefebvre@`, `elodie.moreau@`, `antoine.simon@`, `ines.laurent@` + `example.com` |

Le script crée aussi 5 ateliers, leurs postes et machines, un carnet de contacts et 30 tickets variés
(tous statuts, criticités, impacts, résolutions, demandes d'infos).
⚠ Ne lancez jamais le mode démonstration sur la base de production.

## 6. Déploiement (Supabase + Netlify)

### Supabase (base de données, comptes, photos)

1. Créez un projet sur [supabase.com](https://supabase.com) (région **Paris / eu-west-3** conseillée).
2. Appliquez le schéma depuis votre poste :
   ```bash
   npx supabase login
   npx supabase link --project-ref <ref-du-projet>
   npx supabase db push        # migrations : tables, RLS, fonctions, stockage, données de référence
   ```
3. **Authentication › Sign In / Providers** : laissez *Email* activé, **désactivez « Allow new users to sign up »**.
4. **Authentication › URL Configuration** : *Site URL* = l'adresse Netlify (ex. `https://tdm-assistance.netlify.app`) ;
   *Redirect URLs* : `https://tdm-assistance.netlify.app/**`.
5. Durée de validité des liens e-mail (OTP) : `86400` s (invitations valables 24 h).
6. Récupérez l'URL et les clés dans **Project Settings › API**, mettez-les dans `.env.local`, puis :
   ```bash
   npm run seed -- --prod                                   # administrateurs (liens pour choisir le mot de passe)
   npm run import:excel -- chemin/Indicateurs_Methodes.xlsx  # données du classeur Excel
   ```

### Sans ligne de commande (tout depuis les sites Supabase et Netlify)

1. **Supabase › New project** : nom `tdm-assistance`, région **Paris (eu-west-3)**, mot de passe de base solide.
2. **SQL Editor** : copiez-collez puis exécutez, **dans l'ordre**, les 6 fichiers du dossier
   [`supabase/migrations`](supabase/migrations) (`…000100_schema.sql` → `…000600_indicateurs.sql`).
3. **Authentication › Sign In / Providers** : désactivez « Allow new users to sign up ».
   **Authentication › URL Configuration** : *Site URL* = l'adresse Netlify, *Redirect URLs* = `https://<adresse>.netlify.app/**`.
4. **Authentication › Users › Add user › Create new user** pour chaque administrateur (e-mail + mot de passe,
   « Auto Confirm User » coché), puis dans le **SQL Editor** :
   ```sql
   update public.profiles set role = 'admin', first_name = 'Prénom', last_name = 'Nom' where email = 'prenom.nom@domaine.fr';
   ```
5. **Project Settings › API Keys** (onglet « Legacy API keys ») : copiez l'URL du projet, la clé `anon` et la clé `service_role`.
6. **Netlify › Site configuration › Environment variables** : `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`,
   `SUPABASE_SERVICE_ROLE_KEY`, `NEXT_PUBLIC_APP_URL` (adresse Netlify), `EMAIL_FROM`, `RESEND_API_KEY` (ou `SMTP_*`),
   `DEFAULT_NOTIFICATION_RECIPIENTS` — puis **Deploys › Trigger deploy**.
7. Connectez-vous avec un compte administrateur, puis **Indicateurs › Import / export** : importez le classeur
   `Indicateurs_Methodes.xlsx`. Créez les autres comptes dans **Paramètres › Utilisateurs**.

### Netlify (site web)

Le fichier [`netlify.toml`](netlify.toml) contient déjà la configuration (Node 22, adaptateur Next.js officiel).

**Option 1 – interface Netlify (recommandée, déploiement automatique à chaque modification) :**

1. [app.netlify.com](https://app.netlify.com) › **Add new project › Import an existing project › GitHub** ›
   dépôt `ticket-assistance-insidix`, branche à publier (ex. `main`).
2. Les réglages de build sont repris de `netlify.toml` (ne rien changer).
3. **Site configuration › Environment variables** : ajoutez les variables de la section 4
   (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`,
   `NEXT_PUBLIC_APP_URL` = l'adresse Netlify, `EMAIL_FROM`, `RESEND_API_KEY` ou `SMTP_*`,
   `DEFAULT_NOTIFICATION_RECIPIENTS`).
4. **Deploys › Trigger deploy**. Pensez à reporter l'adresse finale dans Supabase (étape 4 ci-dessus).

**Option 2 – ligne de commande depuis votre poste :**

```bash
npx netlify login
npx netlify init                     # crée le site et le relie au dépôt
npx netlify env:import .env.local    # importe les variables (vérifiez NEXT_PUBLIC_APP_URL)
npx netlify deploy --build --prod
```

> **Plan gratuit Netlify :** 300 crédits par mois, **partagés entre tous les sites du compte**. Chaque mise en
> ligne en production en consomme (environ 15). Une fois le quota atteint, Netlify bloque toute nouvelle mise
> en ligne (« Account credit usage exceeded ») jusqu'au début de la période suivante. Le site déjà en ligne
> continue de fonctionner. Regroupez donc les modifications avant de publier.

## 7. E-mails

| Événement | Destinataires |
| --- | --- |
| Création de ticket | destinataires automatiques (objet `[CRITIQUE] TDM-2026-0042 – Panne presse 3`, photos jointes, lien direct) |
| Changement de statut / nouveau commentaire | créateur du ticket |
| Demander des infos | personne choisie ou saisie — lien sécurisé sans compte (jeton à usage limité) |
| Réponse reçue | personne qui a demandé les infos |
| Transférer | personne choisie (ticket complet + photos) |
| Invitation / mot de passe oublié | utilisateur concerné |

Objets et textes modifiables dans **Paramètres › E-mails et notifications** (variables `{numero}`,
`{titre}`, `{criticite}`, `{lien}`…), avec aperçu et envoi de test. Chaque notification peut y être
désactivée (sauf invitation, mot de passe, demande d'infos et transfert).

**Sans nom de domaine (gratuit)** : le site est accessible à l'adresse fournie par Netlify (`https://<nom>.netlify.app`,
nom modifiable dans *Site configuration › Change site name*). Pour les e-mails, utilisez un compte Gmail en SMTP :
activez la validation en 2 étapes du compte Google, créez un **mot de passe d'application**
(myaccount.google.com › Sécurité › Mots de passe des applications), puis :

```bash
SMTP_HOST=smtp.gmail.com
SMTP_PORT=465
SMTP_SECURE=true
SMTP_USER=votre.compte@gmail.com
SMTP_PASSWORD=<mot de passe d'application à 16 caractères>
EMAIL_FROM="TDM Assistance <votre.compte@gmail.com>"
```

(Gmail limite à environ 500 e-mails par jour, largement suffisant.)

**Avec une adresse d'entreprise (ex. @insidix.com)** :

- *Messagerie Infomaniak* (cas d'Insidix) : `SMTP_HOST=mail.infomaniak.com`, `SMTP_PORT=465`, `SMTP_SECURE=true`,
  `SMTP_USER` = l'adresse complète, `SMTP_PASSWORD` = le mot de passe de cette adresse e-mail (ou un mot de passe
  d'application si la double authentification est activée), `EMAIL_FROM` = `TDM Assistance <la même adresse>`.
  L'adresse d'expédition doit être celle qui s'authentifie.
- *Messagerie Microsoft 365 / Outlook* : `SMTP_HOST=smtp.office365.com`, `SMTP_PORT=587`, `SMTP_SECURE=false`,
  `SMTP_USER` / `EMAIL_FROM` = l'adresse d'envoi (idéalement une boîte dédiée, ex. `tickets@…`), `SMTP_PASSWORD` = son mot
  de passe (ou mot de passe d'application). Le service informatique doit autoriser l'« envoi SMTP authentifié » pour cette boîte.
- *Messagerie Google Workspace* : mêmes réglages que Gmail ci-dessus, avec l'adresse de l'entreprise.
- *Sans passer par le service informatique* : compte gratuit **Brevo** (300 e-mails/jour) — vérifiez votre adresse
  d'entreprise comme expéditeur (lien de confirmation reçu par e-mail), puis `SMTP_HOST=smtp-relay.brevo.com`, `SMTP_PORT=587`,
  `SMTP_SECURE=false`, `SMTP_USER` / `SMTP_PASSWORD` = identifiants SMTP donnés par Brevo, `EMAIL_FROM` = votre adresse.
  Sans authentification du domaine (DKIM), certains messages peuvent arriver dans les indésirables : faites un essai.

Après la mise en ligne : **Paramètres › E-mails et notifications › un modèle › M'envoyer un test**.

**Resend** : vérifiez votre domaine d'envoi dans Resend, puis utilisez une adresse de ce domaine dans `EMAIL_FROM`.

## 8. Tests et qualité

```bash
npm run lint              # ESLint
npm run typecheck         # TypeScript
npm test                  # tests unitaires (KPI du dashboard, trame du formulaire, modèles d'e-mails)
npm run test:integration  # sécurité RLS sur la base locale (après « supabase start » et « npm run seed »)
npm run build             # build de production
```

Les tests d'intégration vérifient notamment : un opérateur ne voit que ses tickets, ne peut ni changer
un statut ni se promouvoir administrateur ; la numérotation et le statut initial sont imposés par la
base ; le dernier administrateur ne peut pas être supprimé ; les paramètres sont protégés.

## 9. Sécurité

- **RLS sur toutes les tables** : un opérateur ne voit que ses tickets (et ceux qui lui sont assignés) ;
  Bureau Méthode et administrateurs voient tout. Un opérateur ne peut avoir que le droit « créer un
  ticket » (contrainte en base sur la matrice des rôles, fonction `has_permission`). Les droits fins (assigner, clôturer, supprimer…)
  sont vérifiés par la base, champ par champ.
- **Déclencheurs** : auteur des commentaires et pièces jointes imposé, numérotation, horodatages,
  historique complet de chaque ticket, journal des modifications de paramètres.
- **Clé `service_role`** uniquement côté serveur, pour les opérations qui l'exigent, toujours après
  vérification des droits de l'utilisateur.
- **Liens de réponse externes** : jeton aléatoire de 256 bits, seule son empreinte SHA-256 est stockée,
  expiration et nombre d'utilisations limités, désactivables, pages non indexées.
- Toutes les pages sont protégées par `proxy.ts` (redirection vers `/connexion`) ; un compte désactivé
  est déconnecté et bloqué côté authentification.

## 10. Maintenance et personnalisation

- **Logo** : remplacez `public/logo-tdm.png` (le fichier actuel est un logo provisoire), ou téléversez-le
  dans **Paramètres › Apparence** (avec le nom du site, le message d'accueil et la couleur principale).
- **Listes, criticités, champs du formulaire, droits, e-mails, dashboard** : tout se règle dans
  **Paramètres**, sans toucher au code.
- **Découpe** : tout se règle dans **Paramètres › Découpe**, sans mise à jour du site :
  - *Coupe et sections › Réglages de coupe* : longueur d'une barre neuve, trait de scie, chute mini à garder, seuil
    d'alerte stock bas, prochain numéro de chute (valeurs par défaut) ;
  - *Coupe et sections › Sections* : ajout de profilés ou de goulottes, et pour chacune son icône
    (automatique, **carré** ou **rectangle**), sa longueur de barre, sa chute mini, son alerte, son lot
    d'achat, sa référence et son prix, son fournisseur et sa photo ;
  - *Machines à découper* : liste des pièces à couper, photo. Les goulottes d'une machine apparaissent
    dans l'atelier Goulottes, ses profilés dans l'atelier Profilés ;
  - *Fournisseurs et bons › Fournisseurs* : adresse, contact, conditions de paiement, fournisseur par défaut ;
  - *Fournisseurs et bons › Bons de commande* : adresse de livraison, contact Insidix, TVA, délai de commande, relance des
    livraisons en retard, préfixe et prochain numéro, mentions en bas du bon.

  Le stock existant se saisit dans **Découpe › Stock** : barres (« Ajouter ») et chutes déjà numérotées
  (« Plusieurs chutes (inventaire) », une ligne `numéro longueur` par chute, copier-coller depuis Excel possible).
- **Évolution du schéma** : ajoutez une migration dans `supabase/migrations/`, appliquez-la
  (`npx supabase db reset` en local, `npx supabase db push` en production), puis régénérez les types :
  `npm run db:types`.
- **Fichier Excel de référence du dashboard** : non fourni à ce jour. Le dashboard et ses exports
  reprennent les indicateurs du cahier des charges ; la structure de l'export `.xlsx` sera alignée sur
  le fichier dès réception (`src/app/api/export/dashboard/route.ts`).

## 11. Dépannage

| Symptôme | Solution |
| --- | --- |
| « Configuration manquante » au démarrage | Vérifiez `.env.local` (URL et clés Supabase) |
| Aucun e-mail reçu | En local : Mailpit (http://127.0.0.1:54324) ; sinon vérifiez `RESEND_API_KEY` / SMTP et `EMAIL_FROM` ; regardez les journaux du serveur |
| « Ce lien n'est plus valide » à l'invitation | Le lien a expiré (24 h) : **Paramètres › Utilisateurs › Mot de passe** renvoie un nouveau lien |
| « E-mail ou mot de passe incorrect » pour un nouvel utilisateur | Il doit d'abord choisir son mot de passe via le lien reçu |
| Une photo ne s'envoie pas | 50 Mo maximum par fichier ; formats image, vidéo ou PDF |
| Impossible de supprimer un atelier, un type… | Il est utilisé par des tickets : masquez-le |
