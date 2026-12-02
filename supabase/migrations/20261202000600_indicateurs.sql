-- =====================================================================
-- TDM Tickets — Indicateurs Méthodes (reprise du classeur « Indicateurs_Methodes »)
--   * listes de référence : versions, causes d'anomalies, causes NC, origines NC,
--     services demandeurs
--   * registres : documents attendus (DÉLAI), contrôles (QUALITÉ),
--     demandes hors tickets (RÉACTIVITÉ), non-conformités (NC)
--   * réglages : année, mode de calcul des délais, objectifs / seuils / sens
--   * tickets : version et service demandeur
-- =====================================================================

-- ---------------------------------------------------------------------
-- Listes de référence (onglet « Paramètres » du classeur)
-- ---------------------------------------------------------------------
create table public.ref_items (
  id         uuid primary key default gen_random_uuid(),
  list       text not null check (list in ('version', 'anomaly_cause', 'nc_cause', 'nc_origin', 'service')),
  label      text not null check (char_length(trim(label)) between 1 and 80),
  position   integer not null default 0,
  hidden     boolean not null default false,
  created_at timestamptz not null default now(),
  unique (list, label)
);
comment on table public.ref_items is 'Listes de référence des indicateurs : versions, causes d''anomalies, causes NC, origines NC, services demandeurs';

-- ---------------------------------------------------------------------
-- Tickets : version et service demandeur
-- ---------------------------------------------------------------------
alter table public.tickets
  add column version_id uuid references public.ref_items (id),
  add column requesting_service_id uuid references public.ref_items (id);
create index tickets_version_idx on public.tickets (version_id);

-- ---------------------------------------------------------------------
-- DÉLAI : documents attendus (une ligne par document)
-- ---------------------------------------------------------------------
create table public.method_documents (
  id             uuid primary key default gen_random_uuid(),
  machine_id     uuid not null references public.machines (id),
  version_id     uuid references public.ref_items (id),
  reference      text check (char_length(reference) <= 60),
  designation    text check (char_length(designation) <= 200),
  planned_date   date not null,
  available_date date,
  comment        text check (char_length(comment) <= 1000),
  created_by     uuid references public.profiles (id) on delete set null,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
create index method_documents_machine_idx on public.method_documents (machine_id, version_id);
comment on table public.method_documents is 'DÉLAI – dossiers attendus : à l''heure si mis à disposition au plus tard à la date prévue';

-- ---------------------------------------------------------------------
-- QUALITÉ : contrôles des données industrielles
-- ---------------------------------------------------------------------
create table public.quality_controls (
  id              uuid primary key default gen_random_uuid(),
  machine_id      uuid not null references public.machines (id),
  version_id      uuid references public.ref_items (id),
  control_date    date,
  controlled      integer not null check (controlled > 0),
  anomalies       jsonb not null default '{}'::jsonb,
  anomalies_total integer not null default 0 check (anomalies_total >= 0),
  comment         text check (char_length(comment) <= 1000),
  created_by      uuid references public.profiles (id) on delete set null,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  constraint quality_controls_total check (anomalies_total <= controlled)
);
comment on column public.quality_controls.anomalies is 'Nombre d''anomalies par cause première : { "<id cause>": n }';
comment on column public.quality_controls.anomalies_total is 'Dossiers avec anomalie Méthodes (somme des causes, calculée automatiquement)';

-- ---------------------------------------------------------------------
-- RÉACTIVITÉ : demandes enregistrées hors tickets (téléphone, e-mail, import Excel)
-- Les tickets du site comptent aussi comme demandes.
-- ---------------------------------------------------------------------
create table public.method_requests (
  id           uuid primary key default gen_random_uuid(),
  number       text check (char_length(number) <= 40),
  requested_on date not null,
  service_id   uuid references public.ref_items (id),
  subject      text check (char_length(subject) <= 300),
  closed_on    date,
  comment      text check (char_length(comment) <= 1000),
  created_by   uuid references public.profiles (id) on delete set null,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  constraint method_requests_dates check (closed_on is null or closed_on >= requested_on)
);

-- ---------------------------------------------------------------------
-- NON-CONFORMITÉS
-- ---------------------------------------------------------------------
create table public.nc_counters (
  year       integer primary key,
  last_value integer not null default 0
);

create table public.nonconformities (
  id          uuid primary key default gen_random_uuid(),
  number      text not null default '' unique,
  machine_id  uuid not null references public.machines (id),
  version_id  uuid references public.ref_items (id),
  cause_id    uuid references public.ref_items (id),
  origin_id   uuid references public.ref_items (id),
  description text check (char_length(description) <= 2000),
  created_on  date not null,
  closed_on   date,
  action      text check (char_length(action) <= 2000),
  ticket_id   uuid references public.tickets (id) on delete set null,
  created_by  uuid references public.profiles (id) on delete set null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  constraint nonconformities_dates check (closed_on is null or closed_on >= created_on)
);
create index nonconformities_dates_idx on public.nonconformities (created_on, closed_on);
create index nonconformities_ticket_idx on public.nonconformities (ticket_id);

-- ---------------------------------------------------------------------
-- Déclencheurs : auteur, horodatage, numéro de NC, total des anomalies
-- ---------------------------------------------------------------------
create or replace function public.registers_stamp()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    if auth.uid() is not null then
      new.created_by := auth.uid();
    end if;
    new.created_at := coalesce(new.created_at, now());
  end if;
  new.updated_at := now();

  if tg_table_name = 'quality_controls' then
    select coalesce(sum(greatest((v)::int, 0)), 0) into new.anomalies_total
    from jsonb_each_text(coalesce(new.anomalies, '{}'::jsonb)) as e(k, v)
    where v ~ '^[0-9]+$';
  end if;
  return new;
end;
$$;

create or replace function public.nonconformities_number()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_year integer := extract(year from coalesce(new.created_on, current_date))::integer;
  v_seq  integer;
begin
  if coalesce(trim(new.number), '') = '' then
    insert into public.nc_counters as c (year, last_value) values (v_year, 1)
    on conflict (year) do update set last_value = c.last_value + 1
    returning last_value into v_seq;
    new.number := 'NC-' || v_year || '-' || lpad(v_seq::text, 3, '0');
  end if;
  return new;
end;
$$;

create trigger method_documents_stamp before insert or update on public.method_documents
  for each row execute function public.registers_stamp();
create trigger quality_controls_stamp before insert or update on public.quality_controls
  for each row execute function public.registers_stamp();
create trigger method_requests_stamp before insert or update on public.method_requests
  for each row execute function public.registers_stamp();
create trigger nonconformities_stamp before insert or update on public.nonconformities
  for each row execute function public.registers_stamp();
create trigger nonconformities_number before insert on public.nonconformities
  for each row execute function public.nonconformities_number();

create trigger ref_items_audit after insert or update or delete on public.ref_items
  for each row execute function public.audit_changes();

-- ---------------------------------------------------------------------
-- Droit « Saisir les indicateurs »
-- ---------------------------------------------------------------------
insert into public.permissions (code, label, description, position) values
  ('manage_indicators', 'Saisir les indicateurs', 'Documents (délai), contrôles qualité, demandes et non-conformités', 10);
insert into public.role_permissions (role, permission, allowed) values
  ('operateur', 'manage_indicators', false),
  ('methode', 'manage_indicators', true),
  ('admin', 'manage_indicators', true);

-- ---------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------
alter table public.ref_items        enable row level security;
alter table public.method_documents enable row level security;
alter table public.quality_controls enable row level security;
alter table public.method_requests  enable row level security;
alter table public.nonconformities  enable row level security;
alter table public.nc_counters      enable row level security;

create policy ref_items_select on public.ref_items for select to authenticated using (public.is_active_user());
create policy ref_items_insert on public.ref_items for insert to authenticated with check (public.has_permission('access_settings'));
create policy ref_items_update on public.ref_items for update to authenticated using (public.has_permission('access_settings')) with check (public.has_permission('access_settings'));
create policy ref_items_delete on public.ref_items for delete to authenticated using (public.has_permission('access_settings'));

do $$
declare
  t text;
begin
  foreach t in array array['method_documents', 'quality_controls', 'method_requests', 'nonconformities'] loop
    execute format(
      'create policy %I on public.%I for select to authenticated using (public.has_permission(''view_dashboard'') or public.has_permission(''manage_indicators''))',
      t || '_select', t);
    execute format('create policy %I on public.%I for insert to authenticated with check (public.has_permission(''manage_indicators''))', t || '_insert', t);
    execute format('create policy %I on public.%I for update to authenticated using (public.has_permission(''manage_indicators'')) with check (public.has_permission(''manage_indicators''))', t || '_update', t);
    execute format('create policy %I on public.%I for delete to authenticated using (public.has_permission(''manage_indicators''))', t || '_delete', t);
  end loop;
end;
$$;

-- ---------------------------------------------------------------------
-- Réglages des indicateurs (valeurs du classeur fourni)
-- ---------------------------------------------------------------------
alter table public.app_settings drop constraint app_settings_key_check;
alter table public.app_settings add constraint app_settings_key_check check (key in ('appearance', 'dashboard', 'general', 'indicators'));

insert into public.app_settings (key, value) values
  ('indicators', jsonb_build_object(
    'year', extract(year from current_date)::integer,
    'delay_mode', 'calendaires',
    'include_suggestions', false,
    'items', jsonb_build_object(
      'delai_respect',      jsonb_build_object('objective', 95,  'alert', 90, 'sense', 'hausse'),
      'qualite_anomalies',  jsonb_build_object('objective', 2,   'alert', 5,  'sense', 'baisse'),
      'reactivite_delai',   jsonb_build_object('objective', 5,   'alert', 10, 'sense', 'baisse'),
      'reactivite_attente', jsonb_build_object('objective', 10,  'alert', 20, 'sense', 'baisse'),
      'nc_delai',           jsonb_build_object('objective', 15,  'alert', 30, 'sense', 'baisse'),
      'nc_volume',          jsonb_build_object('objective', 5,   'alert', 10, 'sense', 'baisse'),
      'nc_ratio',           jsonb_build_object('objective', 100, 'alert', 80, 'sense', 'hausse')
    )
  ))
on conflict (key) do nothing;

-- Listes de référence par défaut (onglet Paramètres du classeur)
insert into public.ref_items (list, label, position) values
  ('version', 'A', 1), ('version', 'V2', 2), ('version', 'V3', 3),
  ('anomaly_cause', 'Nomenclature', 1), ('anomaly_cause', 'Gamme de montage', 2), ('anomaly_cause', 'Autre', 3),
  ('nc_cause', 'Gamme de montage', 1), ('nc_cause', 'Nomenclature', 2), ('nc_cause', 'Plan / cotation', 3),
  ('nc_cause', 'Méthode / process', 4), ('nc_cause', 'Outillage', 5), ('nc_cause', 'Autre', 6),
  ('nc_origin', 'Production', 1), ('nc_origin', 'Client', 2), ('nc_origin', 'Fournisseur', 3),
  ('nc_origin', 'Audit interne', 4), ('nc_origin', 'Contrôle réception', 5),
  ('service', 'Production', 1), ('service', 'Qualité', 2), ('service', 'Achats', 3),
  ('service', 'Bureau d''études', 4), ('service', 'Maintenance', 5), ('service', 'Logistique', 6);

-- Trame : version et service demandeur à l'étape Localisation
update public.form_fields set position = position + 1 where step = 'localisation' and position >= 4;
insert into public.form_fields (key, label, help_text, type, step, applies_to, position, required, visible, is_system, locked) values
  ('version_id', 'Version', 'Version de la machine concernée', 'list', 'localisation', 'all', 4, false, true, true, false),
  ('requesting_service_id', 'Service demandeur', null, 'list', 'localisation', 'all', 6, false, true, true, false);

-- Version / service demandeur : même contrôle de droits et même journal que les autres champs
create or replace function public.tickets_extra_fields_guard()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if (new.version_id is distinct from old.version_id or new.requesting_service_id is distinct from old.requesting_service_id) then
    if auth.uid() is not null and not public.has_permission('edit_ticket') then
      raise exception 'Vous n''avez pas le droit de modifier ce ticket.' using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

create trigger tickets_extra_fields_guard before update on public.tickets
  for each row execute function public.tickets_extra_fields_guard();

create or replace function public.tickets_extra_fields_log()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_fields text[] := '{}';
begin
  if new.version_id is distinct from old.version_id then v_fields := v_fields || 'Version'; end if;
  if new.requesting_service_id is distinct from old.requesting_service_id then v_fields := v_fields || 'Service demandeur'; end if;
  if array_length(v_fields, 1) > 0 then
    insert into public.ticket_events (ticket_id, actor_id, actor_name, type, data)
    values (new.id, public.current_actor_id(), public.current_actor_name(), 'updated', jsonb_build_object('fields', to_jsonb(v_fields)));
  end if;
  return new;
end;
$$;

create trigger tickets_extra_fields_log after update on public.tickets
  for each row execute function public.tickets_extra_fields_log();
