-- =====================================================================
-- TDM Tickets — Schéma principal
-- Tables, types, contraintes et index.
-- Les règles de sécurité (RLS) sont dans la migration suivante.
-- =====================================================================

-- ---------------------------------------------------------------------
-- Types énumérés
-- ---------------------------------------------------------------------
create type public.user_role as enum ('operateur', 'methode', 'admin');

create type public.ticket_status as enum (
  'nouveau',
  'pris_en_charge',
  'en_attente_infos',
  'en_cours',
  'resolu',
  'cloture',
  'rejete'
);

create type public.ticket_frequency as enum (
  'premiere_fois',
  'occasionnel',
  'recurrent',
  'permanent'
);

create type public.field_type as enum (
  'text', 'textarea', 'list', 'number', 'date', 'boolean', 'photo'
);

-- ---------------------------------------------------------------------
-- Listes de l'atelier (paramétrables depuis le site)
-- ---------------------------------------------------------------------
create table public.workshops (
  id         uuid primary key default gen_random_uuid(),
  name       text not null check (char_length(trim(name)) between 1 and 80),
  position   integer not null default 0,
  hidden     boolean not null default false,
  created_at timestamptz not null default now()
);
comment on table public.workshops is 'Ateliers / lignes de production';

create table public.workstations (
  id          uuid primary key default gen_random_uuid(),
  workshop_id uuid references public.workshops (id) on delete set null,
  name        text not null check (char_length(trim(name)) between 1 and 80),
  position    integer not null default 0,
  hidden      boolean not null default false,
  created_at  timestamptz not null default now()
);
comment on table public.workstations is 'Postes de travail (rattachés à un atelier, ou communs si workshop_id est vide)';

create table public.machines (
  id             uuid primary key default gen_random_uuid(),
  workstation_id uuid references public.workstations (id) on delete set null,
  name           text not null check (char_length(trim(name)) between 1 and 80),
  position       integer not null default 0,
  hidden         boolean not null default false,
  created_at     timestamptz not null default now()
);
comment on table public.machines is 'Machines (rattachées à un poste, ou communes si workstation_id est vide)';

create table public.request_types (
  id            uuid primary key default gen_random_uuid(),
  code          text not null unique,
  label         text not null check (char_length(trim(label)) between 1 and 80),
  description   text,
  icon          text not null default 'circle-help',
  color         text not null default '#6366f1' check (color ~* '^#[0-9a-f]{6}$'),
  is_suggestion boolean not null default false,
  position      integer not null default 0,
  hidden        boolean not null default false,
  created_at    timestamptz not null default now()
);
comment on table public.request_types is 'Types de demande (étape 1 du formulaire)';

create table public.criticality_levels (
  id             uuid primary key default gen_random_uuid(),
  code           text not null unique,
  label          text not null check (char_length(trim(label)) between 1 and 40),
  description    text,
  emoji          text,
  color          text not null default '#64748b' check (color ~* '^#[0-9a-f]{6}$'),
  target_minutes integer not null check (target_minutes > 0),
  position       integer not null default 0,
  hidden         boolean not null default false,
  created_at     timestamptz not null default now()
);
comment on table public.criticality_levels is 'Niveaux de criticité et délais cibles de résolution';

create table public.resolution_causes (
  id         uuid primary key default gen_random_uuid(),
  label      text not null check (char_length(trim(label)) between 1 and 80),
  position   integer not null default 0,
  hidden     boolean not null default false,
  created_at timestamptz not null default now()
);
comment on table public.resolution_causes is 'Causes identifiées lors de la résolution';

-- ---------------------------------------------------------------------
-- Utilisateurs, rôles et droits
-- ---------------------------------------------------------------------
create table public.profiles (
  id                  uuid primary key references auth.users (id) on delete cascade,
  email               text not null,
  first_name          text not null default '',
  last_name           text not null default '',
  role                public.user_role not null default 'operateur',
  workshop_id         uuid references public.workshops (id) on delete set null,
  can_manage_settings boolean not null default false,
  active              boolean not null default true,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);
comment on table public.profiles is 'Profil applicatif de chaque compte (rôle, atelier, statut)';
comment on column public.profiles.can_manage_settings is 'Droit « Paramètres » accordé individuellement (Bureau Méthode)';

create table public.permissions (
  code        text primary key,
  label       text not null,
  description text,
  position    integer not null default 0
);
comment on table public.permissions is 'Catalogue des droits applicatifs';

create table public.role_permissions (
  role       public.user_role not null,
  permission text not null references public.permissions (code) on delete cascade,
  allowed    boolean not null default false,
  primary key (role, permission)
);
comment on table public.role_permissions is 'Matrice rôles × droits (les administrateurs ont toujours tous les droits)';

-- ---------------------------------------------------------------------
-- Formulaire de ticket (trame paramétrable)
-- ---------------------------------------------------------------------
create table public.form_fields (
  id          uuid primary key default gen_random_uuid(),
  key         text not null unique check (key ~ '^[a-z][a-z0-9_]{1,40}$'),
  label       text not null check (char_length(trim(label)) between 1 and 120),
  help_text   text,
  placeholder text,
  type        public.field_type not null,
  options     jsonb not null default '[]'::jsonb,
  step        text not null check (step in ('localisation', 'description', 'impact', 'pieces_jointes')),
  applies_to  text not null default 'all' check (applies_to in ('all', 'probleme', 'suggestion')),
  position    integer not null default 0,
  required    boolean not null default false,
  visible     boolean not null default true,
  is_system   boolean not null default false,
  locked      boolean not null default false,
  created_at  timestamptz not null default now()
);
comment on table public.form_fields is 'Champs de la trame de ticket. is_system = colonne native du ticket ; sinon valeur stockée dans tickets.custom_fields';
comment on column public.form_fields.locked is 'Champ indispensable : ne peut être ni masqué, ni rendu facultatif, ni supprimé';

-- ---------------------------------------------------------------------
-- Tickets
-- ---------------------------------------------------------------------
create table public.ticket_counters (
  year       integer primary key,
  last_value integer not null default 0
);
comment on table public.ticket_counters is 'Compteur annuel pour la numérotation TDM-AAAA-0001';

create table public.tickets (
  id                      uuid primary key default gen_random_uuid(),
  number                  text not null default '' unique,
  created_by              uuid references public.profiles (id) on delete set null,
  created_by_name         text,
  request_type_id         uuid not null references public.request_types (id),
  criticality_id          uuid not null references public.criticality_levels (id),
  workshop_id             uuid references public.workshops (id),
  workstation_id          uuid references public.workstations (id),
  machine_id              uuid references public.machines (id),
  part_reference          text,
  title                   text not null check (char_length(trim(title)) between 3 and 120),
  description             text,
  started_at              timestamptz,
  frequency               public.ticket_frequency,
  attempted_actions       text,
  suggestion_current      text,
  suggestion_proposal     text,
  suggestion_gains        text[] not null default '{}',
  suggestion_gain_details text,
  production_stopped      boolean not null default false,
  downtime_minutes        integer check (downtime_minutes >= 0),
  parts_impacted          integer check (parts_impacted >= 0),
  parts_scrapped          integer check (parts_scrapped >= 0),
  people_impacted         integer check (people_impacted >= 0),
  custom_fields           jsonb not null default '{}'::jsonb,
  status                  public.ticket_status not null default 'nouveau',
  assigned_to             uuid references public.profiles (id) on delete set null,
  target_minutes          integer,
  due_at                  timestamptz,
  taken_at                timestamptz,
  resolved_at             timestamptz,
  closed_at               timestamptz,
  rejection_reason        text,
  resolution_cause_id     uuid references public.resolution_causes (id),
  resolution_action       text,
  time_spent_minutes      integer check (time_spent_minutes >= 0),
  archived                boolean not null default false,
  created_at              timestamptz not null default now(),
  updated_at              timestamptz not null default now(),
  constraint tickets_number_format check (number ~ '^[A-Z0-9]+-[0-9]{4}-[0-9]{4,}$'),
  constraint tickets_rejection_reason check (status <> 'rejete' or nullif(trim(rejection_reason), '') is not null),
  constraint tickets_suggestion_gains check (suggestion_gains <@ array['temps', 'qualite', 'securite', 'cout']::text[])
);
comment on table public.tickets is 'Tickets (problèmes, demandes d''assistance, suggestions)';
comment on column public.tickets.number is 'Numéro lisible : TDM-AAAA-0001 (attribué automatiquement)';
comment on column public.tickets.due_at is 'Échéance = création + délai cible de la criticité';
comment on column public.tickets.taken_at is 'Date de prise en charge (premier passage hors « Nouveau »)';

create index tickets_created_by_idx on public.tickets (created_by);
create index tickets_assigned_to_idx on public.tickets (assigned_to);
create index tickets_status_idx on public.tickets (status);
create index tickets_created_at_idx on public.tickets (created_at desc);
create index tickets_request_type_idx on public.tickets (request_type_id);
create index tickets_criticality_idx on public.tickets (criticality_id);
create index tickets_workshop_idx on public.tickets (workshop_id);
create index tickets_workstation_idx on public.tickets (workstation_id);
create index tickets_machine_idx on public.tickets (machine_id);

-- Historique (journal de chaque ticket)
create table public.ticket_events (
  id         bigint generated always as identity primary key,
  ticket_id  uuid not null references public.tickets (id) on delete cascade,
  actor_id   uuid references public.profiles (id) on delete set null,
  actor_name text,
  type       text not null check (type in (
               'created', 'status_changed', 'assigned', 'updated', 'comment',
               'attachment', 'info_requested', 'info_received', 'forwarded',
               'resolved', 'rejected', 'reopened', 'archived'
             )),
  data       jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index ticket_events_ticket_idx on public.ticket_events (ticket_id, created_at);

create table public.ticket_comments (
  id           uuid primary key default gen_random_uuid(),
  ticket_id    uuid not null references public.tickets (id) on delete cascade,
  author_id    uuid references public.profiles (id) on delete set null,
  author_name  text,
  author_email text,
  is_external  boolean not null default false,
  body         text not null check (char_length(trim(body)) between 1 and 5000),
  created_at   timestamptz not null default now()
);
create index ticket_comments_ticket_idx on public.ticket_comments (ticket_id, created_at);

create table public.ticket_attachments (
  id               uuid primary key default gen_random_uuid(),
  ticket_id        uuid not null references public.tickets (id) on delete cascade,
  storage_path     text not null unique,
  file_name        text not null,
  mime_type        text,
  size_bytes       bigint,
  field_key        text,
  uploaded_by      uuid references public.profiles (id) on delete set null,
  uploaded_by_name text,
  created_at       timestamptz not null default now()
);
create index ticket_attachments_ticket_idx on public.ticket_attachments (ticket_id);

-- Demandes d'informations envoyées à une personne extérieure (lien à jeton)
create table public.info_requests (
  id                uuid primary key default gen_random_uuid(),
  ticket_id         uuid not null references public.tickets (id) on delete cascade,
  token_hash        text not null unique,
  recipient_email   text not null,
  recipient_name    text,
  message           text not null,
  requested_by      uuid references public.profiles (id) on delete set null,
  requested_by_name text,
  max_uses          integer not null default 3 check (max_uses between 1 and 20),
  use_count         integer not null default 0,
  expires_at        timestamptz not null,
  answered_at       timestamptz,
  revoked           boolean not null default false,
  created_at        timestamptz not null default now()
);
create index info_requests_ticket_idx on public.info_requests (ticket_id);
comment on column public.info_requests.token_hash is 'SHA-256 du jeton envoyé par e-mail (le jeton en clair n''est jamais stocké)';

-- ---------------------------------------------------------------------
-- E-mails et notifications
-- ---------------------------------------------------------------------
create table public.contacts (
  id           uuid primary key default gen_random_uuid(),
  name         text not null check (char_length(trim(name)) between 1 and 120),
  email        text not null check (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  organization text,
  category     text not null default 'interne' check (category in ('interne', 'fournisseur', 'maintenance', 'autre')),
  phone        text,
  notes        text,
  created_at   timestamptz not null default now()
);
comment on table public.contacts is 'Carnet de contacts pour « Demander des infos » et « Transférer »';

create table public.notification_recipients (
  id              uuid primary key default gen_random_uuid(),
  email           text not null check (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  name            text,
  criticality_id  uuid references public.criticality_levels (id) on delete cascade,
  request_type_id uuid references public.request_types (id) on delete cascade,
  active          boolean not null default true,
  created_at      timestamptz not null default now()
);
comment on table public.notification_recipients is 'Destinataires automatiques à la création d''un ticket (filtre optionnel par criticité / type)';

create table public.email_templates (
  key         text primary key,
  label       text not null,
  description text,
  subject     text not null,
  body        text not null,
  enabled     boolean not null default true,
  variables   text[] not null default '{}',
  updated_at  timestamptz not null default now()
);
comment on table public.email_templates is 'Modèles d''e-mails modifiables (variables entre accolades : {numero}, {titre}…)';

-- ---------------------------------------------------------------------
-- Réglages généraux et journal des actions
-- ---------------------------------------------------------------------
create table public.app_settings (
  key        text primary key check (key in ('appearance', 'dashboard', 'general')),
  value      jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
comment on table public.app_settings is 'Apparence, dashboard et réglages généraux (JSON)';

create table public.audit_log (
  id         bigint generated always as identity primary key,
  actor_id   uuid references public.profiles (id) on delete set null,
  actor_name text,
  action     text not null,
  entity     text not null,
  entity_id  text,
  details    jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index audit_log_created_idx on public.audit_log (created_at desc);
comment on table public.audit_log is 'Journal des modifications de paramètres et de comptes';
