-- =============================================================================
-- Découpe profilés & goulottes (reprise de l'outil « Gestion-Chute »)
--   * atelier (tout compte actif) : trouver une chute, découpe par machine,
--     découpe sur mesure, erreur de coupe ;
--   * Espace méthode (Bureau Méthode + administrateurs) : commandes de bruts,
--     planning, stock, historique / annulation, paramètres et bons de commande.
-- Toutes les opérations de stock passent par des fonctions SQL atomiques
-- (verrou unique : deux postes ne peuvent pas prendre la même chute).
-- =============================================================================

-- Bureau Méthode ou administrateur, compte actif
create or replace function public.is_methode_user()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.profiles where id = auth.uid() and active and role in ('methode', 'admin'));
$$;
revoke all on function public.is_methode_user() from public;
grant execute on function public.is_methode_user() to authenticated, service_role;

-- ---------------------------------------------------------------------
-- Réglages de coupe (une seule ligne)
-- ---------------------------------------------------------------------
create table public.cut_settings (
  id              smallint primary key default 1 check (id = 1),
  bar_length      integer not null default 2000 check (bar_length between 100 and 12000),
  kerf            numeric(4, 1) not null default 5 check (kerf between 0 and 50),
  min_keep        integer not null default 100 check (min_keep between 0 and 12000),
  alert_threshold integer not null default 3 check (alert_threshold between 0 and 1000),
  next_chute_num  integer not null default 1 check (next_chute_num > 0),
  updated_at      timestamptz not null default now()
);
comment on table public.cut_settings is 'Découpe : longueur des barres brutes, trait de scie, chute mini par défaut, seuil d''alerte bruts, prochain numéro de chute';

-- Réglages des bons de commande (Espace méthode uniquement)
create table public.cut_order_settings (
  id               smallint primary key default 1 check (id = 1),
  contact_name     text not null default '' check (char_length(contact_name) <= 80),
  contact_email    text not null default '' check (char_length(contact_email) <= 120),
  vat              numeric(5, 2) not null default 20 check (vat between 0 and 100),
  delivery_address text not null default '' check (char_length(delivery_address) <= 400),
  lead_weeks       integer not null default 1 check (lead_weeks between 0 and 12),
  late_days        integer not null default 7 check (late_days between 1 and 90),
  notes            text not null default '' check (char_length(notes) <= 600),
  order_prefix     text not null default 'G' check (order_prefix ~ '^[A-Z]{0,4}$'),
  next_order_num   integer not null default 1 check (next_order_num > 0),
  updated_at       timestamptz not null default now()
);
comment on table public.cut_order_settings is 'Découpe : contact Insidix, TVA, adresse de livraison, délai de commande du planning, relance, mentions et numérotation des bons';

-- Fournisseurs (Espace méthode uniquement) ; le premier actif est le fournisseur par défaut
create table public.cut_suppliers (
  id            uuid primary key default gen_random_uuid(),
  name          text not null unique check (char_length(trim(name)) between 1 and 80),
  address       text not null default '' check (char_length(address) <= 400),
  contact       text not null default '' check (char_length(contact) <= 200),
  payment_terms text not null default '30 jours fin de mois' check (char_length(payment_terms) <= 120),
  position      integer not null default 0,
  active        boolean not null default true,
  created_at    timestamptz not null default now()
);
comment on table public.cut_suppliers is 'Découpe : fournisseurs des barres brutes (un bon de commande par fournisseur)';

-- ---------------------------------------------------------------------
-- Sections (profilés Elcom et goulottes) et stock de barres brutes
-- ---------------------------------------------------------------------
create table public.cut_sections (
  id         uuid primary key default gen_random_uuid(),
  name       text not null unique check (char_length(trim(name)) between 1 and 40),
  family     text not null check (family in ('profile', 'goulotte')),
  position   integer not null default 0,
  active     boolean not null default true,
  min_keep   integer check (min_keep between 0 and 12000),
  lot_size   integer not null default 1 check (lot_size between 1 and 500),
  brut_qty   integer not null default 0 check (brut_qty >= 0),
  bar_length      integer check (bar_length between 100 and 12000),
  alert_threshold integer check (alert_threshold between 0 and 1000),
  supplier_id     uuid references public.cut_suppliers (id) on delete set null,
  photo_url       text check (char_length(photo_url) <= 500),
  created_at timestamptz not null default now()
);
comment on table public.cut_sections is 'Découpe : sections (profilés / goulottes), chute mini (vide = automatique), lot d''achat, barres brutes en stock';
comment on column public.cut_sections.bar_length is 'Longueur d''une barre neuve ; vide = réglage général';
comment on column public.cut_sections.alert_threshold is 'Seuil d''alerte de stock bas ; vide = réglage général';
comment on column public.cut_sections.supplier_id is 'Fournisseur ; vide = fournisseur par défaut (premier de la liste)';
comment on column public.cut_sections.min_keep is 'Chute mini gardée ; vide = plus petite pièce de la section dans les machines, sinon réglage général';

-- Références et prix d'achat (Espace méthode uniquement)
create table public.cut_section_prices (
  section_id   uuid primary key references public.cut_sections (id) on delete cascade,
  supplier_ref text not null default '' check (char_length(supplier_ref) <= 80),
  unit_price   numeric(10, 2) not null default 0 check (unit_price >= 0)
);

-- ---------------------------------------------------------------------
-- Machines et leur liste de découpe
-- ---------------------------------------------------------------------
create table public.cut_machines (
  id         uuid primary key default gen_random_uuid(),
  name       text not null unique check (char_length(trim(name)) between 1 and 40),
  image      text not null default 'cp3' check (image in ('cp3', 'cp3xl')),
  photo_url  text check (char_length(photo_url) <= 500),
  position   integer not null default 0,
  active     boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.cut_machine_pieces (
  id         uuid primary key default gen_random_uuid(),
  machine_id uuid not null references public.cut_machines (id) on delete cascade,
  section_id uuid not null references public.cut_sections (id),
  length     integer not null check (length between 1 and 12000),
  qty        integer not null check (qty between 1 and 100),
  position   integer not null default 0
);
create index cut_machine_pieces_machine_idx on public.cut_machine_pieces (machine_id, position);
create index cut_machine_pieces_section_idx on public.cut_machine_pieces (section_id);

-- ---------------------------------------------------------------------
-- Stock de chutes (numérotées)
-- ---------------------------------------------------------------------
create table public.cut_chutes (
  id         uuid primary key default gen_random_uuid(),
  num        integer not null unique check (num > 0),
  section_id uuid not null references public.cut_sections (id),
  length     integer not null check (length > 0),
  created_at timestamptz not null default now(),
  created_by uuid references public.profiles (id) on delete set null
);
create index cut_chutes_section_idx on public.cut_chutes (section_id, length);

-- ---------------------------------------------------------------------
-- Historique des découpes (une opération = une découpe, un plan ou une erreur de coupe)
-- ---------------------------------------------------------------------
create table public.cut_operations (
  id              uuid primary key default gen_random_uuid(),
  seq             bigint generated always as identity,
  kind            text not null check (kind in ('cut', 'plan', 'miscut')),
  ref             text check (char_length(ref) <= 120),
  created_at      timestamptz not null default now(),
  created_by      uuid references public.profiles (id) on delete set null,
  created_by_name text,
  cancelled_at    timestamptz,
  cancelled_by    text
);
create index cut_operations_seq_idx on public.cut_operations (seq desc);

create table public.cut_history (
  id            uuid primary key default gen_random_uuid(),
  operation_id  uuid not null references public.cut_operations (id) on delete cascade,
  position      integer not null default 0,
  section_id    uuid not null references public.cut_sections (id),
  cuts          integer[] not null,
  source        text not null check (source in ('chute', 'barre', 'erreur')),
  source_length integer,
  source_num    integer,
  remainder     integer not null default 0,
  kept          boolean not null default false,
  kept_num      integer
);
create index cut_history_operation_idx on public.cut_history (operation_id, position);

-- Entrées / sorties de barres brutes
create table public.cut_brut_moves (
  id              uuid primary key default gen_random_uuid(),
  section_id      uuid not null references public.cut_sections (id) on delete cascade,
  delta           integer not null,
  reason          text not null check (char_length(reason) <= 160),
  created_at      timestamptz not null default now(),
  created_by      uuid references public.profiles (id) on delete set null,
  created_by_name text
);
create index cut_brut_moves_date_idx on public.cut_brut_moves (created_at desc);

-- ---------------------------------------------------------------------
-- Commandes de bruts (bons de commande) et planning des machines
-- ---------------------------------------------------------------------
create table public.cut_planning (
  id         uuid primary key default gen_random_uuid(),
  week       text not null check (week ~ '^\d{4}-W\d{2}$'),
  machine_id uuid not null references public.cut_machines (id),
  qty        integer not null check (qty between 1 and 100),
  status     text not null default 'todo' check (status in ('todo', 'ordered', 'nothing')),
  created_at timestamptz not null default now(),
  created_by uuid references public.profiles (id) on delete set null
);
create index cut_planning_week_idx on public.cut_planning (week);

create table public.cut_orders (
  id               uuid primary key default gen_random_uuid(),
  number           text not null unique,
  kind             text not null check (kind in ('immediate', 'planned')),
  ref              text check (char_length(ref) <= 160),
  status           text not null default 'ordered' check (status in ('ordered', 'received', 'cancelled')),
  arrival_date     date,
  supplier_id      uuid references public.cut_suppliers (id) on delete set null,
  planning_id      uuid references public.cut_planning (id) on delete set null,
  supplier_name    text not null default '',
  supplier         text not null default '',
  contact_name     text not null default '',
  contact_email    text not null default '',
  payment_terms    text not null default '',
  delivery_address text not null default '',
  vat              numeric(5, 2) not null default 0,
  notes            text not null default '',
  created_at       timestamptz not null default now(),
  created_by       uuid references public.profiles (id) on delete set null,
  created_by_name  text,
  received_at      timestamptz,
  received_by_name text
);
create index cut_orders_date_idx on public.cut_orders (created_at desc);
create index cut_orders_planning_idx on public.cut_orders (planning_id);

create table public.cut_order_lines (
  id           uuid primary key default gen_random_uuid(),
  order_id     uuid not null references public.cut_orders (id) on delete cascade,
  section_id   uuid not null references public.cut_sections (id),
  section_name text not null,
  supplier_ref text not null default '',
  qty          integer not null check (qty between 1 and 1000),
  unit_price   numeric(10, 2) not null default 0
);
create index cut_order_lines_order_idx on public.cut_order_lines (order_id);

-- ---------------------------------------------------------------------
-- Sécurité (RLS)
--   lecture atelier : réglages de coupe, sections, machines, chutes ;
--   Espace méthode : tout le reste ; écritures de stock via les fonctions ci-dessous.
-- ---------------------------------------------------------------------
alter table public.cut_settings       enable row level security;
alter table public.cut_order_settings enable row level security;
alter table public.cut_suppliers      enable row level security;
alter table public.cut_sections       enable row level security;
alter table public.cut_section_prices enable row level security;
alter table public.cut_machines       enable row level security;
alter table public.cut_machine_pieces enable row level security;
alter table public.cut_chutes         enable row level security;
alter table public.cut_operations     enable row level security;
alter table public.cut_history        enable row level security;
alter table public.cut_brut_moves     enable row level security;
alter table public.cut_orders         enable row level security;
alter table public.cut_order_lines    enable row level security;
alter table public.cut_planning       enable row level security;

create policy cut_settings_select on public.cut_settings for select to authenticated using (public.is_active_user());
create policy cut_settings_update on public.cut_settings for update to authenticated using (public.is_methode_user()) with check (public.is_methode_user());

create policy cut_sections_select on public.cut_sections for select to authenticated using (public.is_active_user());
create policy cut_sections_insert on public.cut_sections for insert to authenticated with check (public.is_methode_user() and brut_qty = 0);
create policy cut_sections_update on public.cut_sections for update to authenticated using (public.is_methode_user()) with check (public.is_methode_user());
create policy cut_sections_delete on public.cut_sections for delete to authenticated using (public.is_methode_user());

create policy cut_machines_select on public.cut_machines for select to authenticated using (public.is_active_user());
create policy cut_machines_insert on public.cut_machines for insert to authenticated with check (public.is_methode_user());
create policy cut_machines_update on public.cut_machines for update to authenticated using (public.is_methode_user()) with check (public.is_methode_user());
create policy cut_machines_delete on public.cut_machines for delete to authenticated using (public.is_methode_user());

create policy cut_machine_pieces_select on public.cut_machine_pieces for select to authenticated using (public.is_active_user());
create policy cut_machine_pieces_insert on public.cut_machine_pieces for insert to authenticated with check (public.is_methode_user());
create policy cut_machine_pieces_update on public.cut_machine_pieces for update to authenticated using (public.is_methode_user()) with check (public.is_methode_user());
create policy cut_machine_pieces_delete on public.cut_machine_pieces for delete to authenticated using (public.is_methode_user());

create policy cut_chutes_select on public.cut_chutes for select to authenticated using (public.is_active_user());
create policy cut_chutes_delete on public.cut_chutes for delete to authenticated using (public.is_methode_user());

do $$
declare
  t text;
begin
  foreach t in array array['cut_order_settings', 'cut_section_prices', 'cut_operations', 'cut_history', 'cut_brut_moves', 'cut_orders', 'cut_order_lines'] loop
    execute format('create policy %I on public.%I for select to authenticated using (public.is_methode_user())', t || '_select', t);
  end loop;
end;
$$;
create policy cut_order_settings_update on public.cut_order_settings for update to authenticated using (public.is_methode_user()) with check (public.is_methode_user());
create policy cut_section_prices_insert on public.cut_section_prices for insert to authenticated with check (public.is_methode_user());
create policy cut_section_prices_update on public.cut_section_prices for update to authenticated using (public.is_methode_user()) with check (public.is_methode_user());
create policy cut_section_prices_delete on public.cut_section_prices for delete to authenticated using (public.is_methode_user());

create policy cut_planning_select on public.cut_planning for select to authenticated using (public.is_methode_user());
create policy cut_planning_insert on public.cut_planning for insert to authenticated with check (public.is_methode_user() and status = 'todo');

create policy cut_suppliers_select on public.cut_suppliers for select to authenticated using (public.is_methode_user());
create policy cut_suppliers_insert on public.cut_suppliers for insert to authenticated with check (public.is_methode_user());
create policy cut_suppliers_update on public.cut_suppliers for update to authenticated using (public.is_methode_user()) with check (public.is_methode_user());
create policy cut_suppliers_delete on public.cut_suppliers for delete to authenticated using (public.is_methode_user());
create policy cut_planning_update on public.cut_planning for update to authenticated using (public.is_methode_user()) with check (public.is_methode_user());
create policy cut_planning_delete on public.cut_planning for delete to authenticated using (public.is_methode_user());

-- Le stock de bruts ne se modifie que par les fonctions (mouvements tracés)
create or replace function public.cut_sections_guard()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.brut_qty is distinct from old.brut_qty and current_setting('app.cut_stock', true) is distinct from 'on' then
    new.brut_qty := old.brut_qty;
  end if;
  return new;
end;
$$;
create trigger cut_sections_guard before update on public.cut_sections
  for each row execute function public.cut_sections_guard();

-- ---------------------------------------------------------------------
-- Calculs partagés
-- ---------------------------------------------------------------------
-- Position atteinte dans la barre après une série de coupes (trait de scie compris)
create or replace function public.cut_used_length(p_pieces integer[], p_total numeric, p_kerf numeric)
returns numeric
language plpgsql
immutable
as $$
declare
  pos numeric := 0;
  len integer;
begin
  foreach len in array p_pieces loop
    pos := pos + len;
    if pos < p_total then
      pos := least(p_total, pos + p_kerf);
    end if;
  end loop;
  return pos;
end;
$$;

-- Chute mini gardée pour une section : réglage de la section, sinon plus petite pièce des machines, sinon réglage général
create or replace function public.cut_min_keep(p_section uuid)
returns integer
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    (select min_keep from public.cut_sections where id = p_section),
    (select min(mp.length) from public.cut_machine_pieces mp join public.cut_machines m on m.id = mp.machine_id
      where mp.section_id = p_section and m.active),
    (select min_keep from public.cut_settings where id = 1),
    100
  );
$$;

-- Mouvement de bruts tracé (usage interne des fonctions)
create or replace function public.cut_move_bruts(p_section uuid, p_delta integer, p_reason text)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_qty integer;
  v_name text;
begin
  select brut_qty, name into v_qty, v_name from public.cut_sections where id = p_section for update;
  if not found then
    raise exception 'Section introuvable.' using errcode = 'P0001';
  end if;
  if v_qty + p_delta < 0 then
    raise exception 'Impossible de retirer % barre(s) brute(s) % : il n''y en a que % en stock.', -p_delta, v_name, v_qty using errcode = 'P0001';
  end if;
  perform set_config('app.cut_stock', 'on', true);
  update public.cut_sections set brut_qty = v_qty + p_delta where id = p_section;
  perform set_config('app.cut_stock', 'off', true);
  insert into public.cut_brut_moves (section_id, delta, reason, created_by, created_by_name)
  values (p_section, p_delta, left(p_reason, 160), public.current_actor_id(), public.current_actor_name());
  return v_qty + p_delta;
end;
$$;
revoke all on function public.cut_move_bruts(uuid, integer, text) from public, authenticated, anon;

-- Numéro de la prochaine chute
create or replace function public.cut_next_num()
returns integer
language sql
security definer
set search_path = public
as $$
  update public.cut_settings set next_chute_num = greatest(next_chute_num, coalesce((select max(num) from public.cut_chutes), 0) + 1) + 1
  where id = 1
  returning next_chute_num - 1;
$$;
revoke all on function public.cut_next_num() from public, authenticated, anon;

-- ---------------------------------------------------------------------
-- Valider une découpe ou un plan
--   p_bars : [{ section_id, source: 'chute' | 'barre', chute_id, pieces: [mm, ...] }]
--   Renvoie { operation_id, kept: [numéro de chute gardée ou null, ...] }
-- ---------------------------------------------------------------------
create or replace function public.cut_apply_plan(p_bars jsonb, p_kind text default 'plan', p_ref text default null)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  s public.cut_settings%rowtype;
  b jsonb;
  v_pieces integer[];
  v_section public.cut_sections%rowtype;
  v_total numeric;
  v_chute public.cut_chutes%rowtype;
  v_rem integer;
  v_keep boolean;
  v_num integer;
  v_op uuid;
  v_kept jsonb := '[]'::jsonb;
  v_missing text;
  v_pos integer := 0;
  r record;
begin
  if not public.is_active_user() then
    raise exception 'Accès refusé.' using errcode = '42501';
  end if;
  if p_kind not in ('cut', 'plan') then
    raise exception 'Type de découpe invalide.' using errcode = 'P0001';
  end if;
  if jsonb_typeof(p_bars) is distinct from 'array' or jsonb_array_length(p_bars) = 0 then
    raise exception 'Le plan est vide.' using errcode = 'P0001';
  end if;
  if jsonb_array_length(p_bars) > 400 then
    raise exception 'Plan trop grand (400 barres maximum).' using errcode = 'P0001';
  end if;

  -- Une seule découpe validée à la fois
  perform pg_advisory_xact_lock(hashtext('tdm_cut_stock'));
  select * into s from public.cut_settings where id = 1;

  if (select count(*) from jsonb_array_elements(p_bars) e where e->>'source' = 'chute')
     <> (select count(distinct e->>'chute_id') from jsonb_array_elements(p_bars) e where e->>'source' = 'chute') then
    raise exception 'Plan invalide.' using errcode = 'P0001';
  end if;

  -- 1. Tout vérifier avant de modifier quoi que ce soit
  for b in select value from jsonb_array_elements(p_bars) loop
    if jsonb_typeof(b->'pieces') is distinct from 'array' or jsonb_array_length(b->'pieces') = 0 or jsonb_array_length(b->'pieces') > 200 then
      raise exception 'Plan invalide.' using errcode = 'P0001';
    end if;
    select array_agg(round(x::numeric)::integer order by o) into v_pieces
    from jsonb_array_elements_text(b->'pieces') with ordinality as t(x, o);
    if exists (select 1 from unnest(v_pieces) p where p is null or p <= 0) then
      raise exception 'Plan invalide.' using errcode = 'P0001';
    end if;
    select * into v_section from public.cut_sections where id = (b->>'section_id')::uuid;
    if not found or not v_section.active then
      raise exception 'Section inconnue ou désactivée.' using errcode = 'P0001';
    end if;
    if b->>'source' = 'chute' then
      select * into v_chute from public.cut_chutes where id = (b->>'chute_id')::uuid for update;
      if not found then
        raise exception 'La chute choisie vient d''être utilisée par quelqu''un d''autre. Recalculez.' using errcode = 'P0001';
      end if;
      if v_chute.section_id <> v_section.id then
        raise exception 'Plan invalide.' using errcode = 'P0001';
      end if;
      v_total := v_chute.length;
    elsif b->>'source' = 'barre' then
      v_total := coalesce(v_section.bar_length, s.bar_length);
    else
      raise exception 'Plan invalide.' using errcode = 'P0001';
    end if;
    if (select sum(p) from unnest(v_pieces) p) + s.kerf * (array_length(v_pieces, 1) - 1) > v_total then
      raise exception 'Les paramètres ou le stock ont changé. Recalculez.' using errcode = 'P0001';
    end if;
  end loop;

  -- Barres brutes suffisantes ?
  select string_agg(x.name || ' (' || x.n || ' nécessaire(s), ' || x.brut_qty || ' en stock)', ', ' order by x.position)
  into v_missing
  from (
    select sc.name, sc.position, sc.brut_qty, count(*) as n
    from jsonb_array_elements(p_bars) e
    join public.cut_sections sc on sc.id = (e->>'section_id')::uuid
    where e->>'source' = 'barre'
    group by sc.id
  ) x
  where x.n > x.brut_qty;
  if v_missing is not null then
    raise exception 'Barres brutes insuffisantes : %. Découpe impossible tant que le stock n''est pas complété (Espace méthode).', v_missing using errcode = 'P0001';
  end if;

  -- 2. Appliquer : chutes utilisées retirées, restes numérotés, historique
  insert into public.cut_operations (kind, ref, created_by, created_by_name)
  values (p_kind, nullif(left(trim(coalesce(p_ref, '')), 120), ''), public.current_actor_id(), public.current_actor_name())
  returning id into v_op;

  for b in select value from jsonb_array_elements(p_bars) loop
    select array_agg(round(x::numeric)::integer order by o) into v_pieces
    from jsonb_array_elements_text(b->'pieces') with ordinality as t(x, o);
    v_chute := null;
    if b->>'source' = 'chute' then
      delete from public.cut_chutes where id = (b->>'chute_id')::uuid returning * into v_chute;
      v_total := v_chute.length;
    else
      select coalesce(bar_length, s.bar_length) into v_total from public.cut_sections where id = (b->>'section_id')::uuid;
    end if;
    v_rem := floor(v_total - public.cut_used_length(v_pieces, v_total, s.kerf));
    v_keep := v_rem > 0 and v_rem >= public.cut_min_keep((b->>'section_id')::uuid);
    v_num := null;
    if v_keep then
      v_num := public.cut_next_num();
      insert into public.cut_chutes (num, section_id, length, created_by)
      values (v_num, (b->>'section_id')::uuid, v_rem, public.current_actor_id());
    end if;
    insert into public.cut_history (operation_id, position, section_id, cuts, source, source_length, source_num, remainder, kept, kept_num)
    values (v_op, v_pos, (b->>'section_id')::uuid, v_pieces, b->>'source', v_total::integer, v_chute.num, v_rem, v_keep, v_num);
    v_kept := v_kept || coalesce(to_jsonb(v_num), 'null'::jsonb);
    v_pos := v_pos + 1;
  end loop;

  for r in
    select (e->>'section_id')::uuid as sid, count(*)::integer as n
    from jsonb_array_elements(p_bars) e
    where e->>'source' = 'barre'
    group by 1
  loop
    perform public.cut_move_bruts(r.sid, -r.n,
      case when p_kind = 'cut' then 'Découpe ' || (p_bars->0->'pieces'->>0) || ' mm' else 'Plan de découpe' end
      || coalesce(' – ' || nullif(left(trim(coalesce(p_ref, '')), 80), ''), ''));
  end loop;

  return jsonb_build_object('operation_id', v_op, 'kept', v_kept);
end;
$$;

-- Pièce coupée par erreur : plus courte que la chute mini = rebut, sinon elle entre dans le stock
create or replace function public.cut_miscut(p_section uuid, p_length integer)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_bar integer;
  v_min integer;
  v_keep boolean;
  v_num integer;
  v_op uuid;
begin
  if not public.is_active_user() then
    raise exception 'Accès refusé.' using errcode = '42501';
  end if;
  select coalesce(sc.bar_length, s.bar_length) into v_bar
  from public.cut_sections sc cross join public.cut_settings s
  where sc.id = p_section and sc.active and s.id = 1;
  if not found then
    raise exception 'Section inconnue ou désactivée.' using errcode = 'P0001';
  end if;
  if p_length is null or p_length <= 0 or p_length > v_bar then
    raise exception 'Longueur invalide (1 à % mm).', v_bar using errcode = 'P0001';
  end if;
  perform pg_advisory_xact_lock(hashtext('tdm_cut_stock'));
  v_min := public.cut_min_keep(p_section);
  v_keep := p_length >= v_min;
  if v_keep then
    v_num := public.cut_next_num();
    insert into public.cut_chutes (num, section_id, length, created_by) values (v_num, p_section, p_length, public.current_actor_id());
  end if;
  insert into public.cut_operations (kind, created_by, created_by_name)
  values ('miscut', public.current_actor_id(), public.current_actor_name())
  returning id into v_op;
  insert into public.cut_history (operation_id, section_id, cuts, source, remainder, kept, kept_num)
  values (v_op, p_section, array[p_length], 'erreur', p_length, v_keep, v_num);
  return jsonb_build_object('kept', v_keep, 'num', v_num, 'min_keep', v_min);
end;
$$;

-- Annuler la dernière découpe (Espace méthode)
create or replace function public.cut_undo_last(p_operation uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_op public.cut_operations%rowtype;
  v_missing text;
  r record;
begin
  if not public.is_methode_user() then
    raise exception 'Réservé au Bureau Méthode et aux administrateurs.' using errcode = '42501';
  end if;
  perform pg_advisory_xact_lock(hashtext('tdm_cut_stock'));
  select * into v_op from public.cut_operations where cancelled_at is null order by seq desc limit 1;
  if not found then
    raise exception 'Aucune découpe à annuler.' using errcode = 'P0001';
  end if;
  if v_op.id <> p_operation then
    raise exception 'L''historique a changé entre-temps : rechargez la page et recommencez.' using errcode = 'P0001';
  end if;
  select string_agg('n° ' || h.kept_num, ', ') into v_missing
  from public.cut_history h
  where h.operation_id = v_op.id and h.kept_num is not null
    and not exists (select 1 from public.cut_chutes c where c.num = h.kept_num);
  if v_missing is not null then
    raise exception 'Impossible d''annuler : la chute % issue de cette découpe a déjà été utilisée ou retirée.', v_missing using errcode = 'P0001';
  end if;

  delete from public.cut_chutes c using public.cut_history h
  where h.operation_id = v_op.id and h.kept_num is not null and c.num = h.kept_num;
  insert into public.cut_chutes (num, section_id, length)
  select h.source_num, h.section_id, h.source_length
  from public.cut_history h
  where h.operation_id = v_op.id and h.source = 'chute' and h.source_num is not null;
  for r in
    select section_id, count(*)::integer as n from public.cut_history
    where operation_id = v_op.id and source = 'barre' group by section_id
  loop
    perform public.cut_move_bruts(r.section_id, r.n, 'Annulation de découpe');
  end loop;
  update public.cut_operations set cancelled_at = now(), cancelled_by = public.current_actor_name() where id = v_op.id;
  return jsonb_build_object('operation_id', v_op.id);
end;
$$;

-- Ajout / retrait manuel de barres brutes (Espace méthode)
create or replace function public.cut_adjust_bruts(p_section uuid, p_delta integer, p_reason text)
returns integer
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_methode_user() then
    raise exception 'Réservé au Bureau Méthode et aux administrateurs.' using errcode = '42501';
  end if;
  if p_delta is null or p_delta = 0 or abs(p_delta) > 1000 then
    raise exception 'Quantité invalide (1 à 1000).' using errcode = 'P0001';
  end if;
  perform pg_advisory_xact_lock(hashtext('tdm_cut_stock'));
  return public.cut_move_bruts(p_section, p_delta,
    coalesce(nullif(trim(p_reason), ''), case when p_delta > 0 then 'Ajout manuel' else 'Retrait manuel' end));
end;
$$;

-- Ajout manuel de chutes (Espace méthode), une ou plusieurs (inventaire)
--   p_items : [{ length, num (facultatif : numéro déjà écrit sur la chute) }]
--   Renvoie la liste des numéros attribués
create or replace function public.cut_add_chutes(p_section uuid, p_items jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_bar integer;
  e jsonb;
  v_len integer;
  v_num integer;
  v_explicit integer[] := '{}';
  v_nums jsonb := '[]'::jsonb;
begin
  if not public.is_methode_user() then
    raise exception 'Réservé au Bureau Méthode et aux administrateurs.' using errcode = '42501';
  end if;
  select coalesce(sc.bar_length, s.bar_length) into v_bar
  from public.cut_sections sc cross join public.cut_settings s
  where sc.id = p_section and s.id = 1;
  if not found then
    raise exception 'Section introuvable.' using errcode = 'P0001';
  end if;
  if jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items) = 0 or jsonb_array_length(p_items) > 500 then
    raise exception 'Liste vide ou trop longue (500 chutes maximum).' using errcode = 'P0001';
  end if;
  perform pg_advisory_xact_lock(hashtext('tdm_cut_stock'));

  -- 1) Contrôle de toute la liste avant d'ajouter quoi que ce soit
  for e in select value from jsonb_array_elements(p_items) loop
    v_len := round((e->>'length')::numeric)::integer;
    if v_len is null or v_len <= 0 or v_len > v_bar then
      raise exception 'Longueur invalide : % (1 à % mm).', coalesce(e->>'length', '?'), v_bar using errcode = 'P0001';
    end if;
    if nullif(e->>'num', '') is not null then
      v_num := round((e->>'num')::numeric)::integer;
      if v_num <= 0 then
        raise exception 'Numéro de chute invalide : %.', e->>'num' using errcode = 'P0001';
      end if;
      if v_num = any (v_explicit) then
        raise exception 'Le numéro % apparaît deux fois dans la liste.', v_num using errcode = 'P0001';
      end if;
      if exists (select 1 from public.cut_chutes where num = v_num) then
        raise exception 'La chute n° % est déjà en stock.', v_num using errcode = 'P0001';
      end if;
      v_explicit := v_explicit || v_num;
    end if;
  end loop;

  -- 2) Les numéros automatiques continuent après les numéros repris
  if cardinality(v_explicit) > 0 then
    update public.cut_settings set next_chute_num = greatest(next_chute_num, (select max(x) from unnest(v_explicit) x) + 1) where id = 1;
  end if;

  -- 3) Ajout, dans l'ordre de la liste
  for e in select value from jsonb_array_elements(p_items) loop
    v_len := round((e->>'length')::numeric)::integer;
    if nullif(e->>'num', '') is not null then
      v_num := round((e->>'num')::numeric)::integer;
    else
      v_num := public.cut_next_num();
    end if;
    insert into public.cut_chutes (num, section_id, length, created_by) values (v_num, p_section, v_len, public.current_actor_id());
    v_nums := v_nums || to_jsonb(v_num);
  end loop;
  return v_nums;
end;
$$;

-- Créer les bons de commande (commande immédiate ou ligne du planning) : un bon par fournisseur
--   p_lines : [{ section_id, qty }]
--   Renvoie [{ id, number, supplier }]
create or replace function public.cut_create_order(p_lines jsonb, p_kind text, p_ref text default null, p_arrival date default null, p_planning uuid default null)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  c public.cut_order_settings%rowtype;
  sup public.cut_suppliers%rowtype;
  g record;
  v_default uuid;
  v_id uuid;
  v_number text;
  v_count integer;
  v_result jsonb := '[]'::jsonb;
begin
  if not public.is_methode_user() then
    raise exception 'Réservé au Bureau Méthode et aux administrateurs.' using errcode = '42501';
  end if;
  if p_kind not in ('immediate', 'planned') then
    raise exception 'Type de commande invalide.' using errcode = 'P0001';
  end if;
  if jsonb_typeof(p_lines) is distinct from 'array' then
    raise exception 'Commande invalide.' using errcode = 'P0001';
  end if;
  perform pg_advisory_xact_lock(hashtext('tdm_cut_orders'));

  select id into v_default from public.cut_suppliers where active order by position, name limit 1;
  create temporary table if not exists cut_tmp_lines (section_id uuid, qty integer, supplier_id uuid) on commit drop;
  delete from cut_tmp_lines where true; -- condition requise par safeupdate (PostgREST)
  insert into cut_tmp_lines
  select x.section_id, x.qty, coalesce(sc.supplier_id, v_default)
  from (
    select (e->>'section_id')::uuid as section_id, sum(round((e->>'qty')::numeric))::integer as qty
    from jsonb_array_elements(p_lines) e
    where coalesce(round((e->>'qty')::numeric), 0) > 0
    group by 1
  ) x
  left join public.cut_sections sc on sc.id = x.section_id;
  select count(*) into v_count from cut_tmp_lines;
  if v_count = 0 then
    raise exception 'Aucune quantité à commander.' using errcode = 'P0001';
  end if;
  if exists (select 1 from cut_tmp_lines t where t.qty > 1000 or not exists (select 1 from public.cut_sections sc where sc.id = t.section_id)) then
    raise exception 'Commande invalide (1 à 1000 barres par section).' using errcode = 'P0001';
  end if;
  if p_planning is not null and not exists (select 1 from public.cut_planning where id = p_planning and status = 'todo') then
    raise exception 'Cette ligne du planning a déjà été traitée.' using errcode = 'P0001';
  end if;

  for g in
    select t.supplier_id
    from cut_tmp_lines t left join public.cut_suppliers su on su.id = t.supplier_id
    group by t.supplier_id, su.position, su.name
    order by su.position nulls last, su.name
  loop
    sup := null;
    if g.supplier_id is not null then
      select * into sup from public.cut_suppliers where id = g.supplier_id;
    end if;
    -- Prochain numéro libre (le compteur peut avoir été modifié dans les paramètres)
    loop
      update public.cut_order_settings set next_order_num = next_order_num + 1, updated_at = now() where id = 1
      returning * into c;
      v_number := c.order_prefix || lpad((c.next_order_num - 1)::text, 5, '0');
      exit when not exists (select 1 from public.cut_orders where number = v_number);
    end loop;

    insert into public.cut_orders (number, kind, ref, arrival_date, supplier_id, planning_id, supplier_name, supplier,
                                   contact_name, contact_email, payment_terms, delivery_address, vat, notes, created_by, created_by_name)
    values (v_number, p_kind, nullif(left(trim(coalesce(p_ref, '')), 160), ''), p_arrival, g.supplier_id, p_planning,
            coalesce(sup.name, ''), concat_ws(E'\n', nullif(sup.address, ''), nullif(sup.contact, '')),
            c.contact_name, c.contact_email, coalesce(sup.payment_terms, ''), c.delivery_address, c.vat, c.notes,
            public.current_actor_id(), public.current_actor_name())
    returning id into v_id;

    insert into public.cut_order_lines (order_id, section_id, section_name, supplier_ref, qty, unit_price)
    select v_id, t.section_id, sc.name, coalesce(pr.supplier_ref, ''), t.qty, coalesce(pr.unit_price, 0)
    from cut_tmp_lines t
    join public.cut_sections sc on sc.id = t.section_id
    left join public.cut_section_prices pr on pr.section_id = t.section_id
    where t.supplier_id is not distinct from g.supplier_id
    order by sc.position, sc.name;

    v_result := v_result || jsonb_build_object('id', v_id, 'number', v_number, 'supplier', coalesce(sup.name, ''));
  end loop;

  if p_planning is not null then
    update public.cut_planning set status = 'ordered' where id = p_planning;
  end if;
  return v_result;
end;
$$;

-- Réception d'une commande : les barres entrent en stock
create or replace function public.cut_receive_order(p_order uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order public.cut_orders%rowtype;
  r record;
begin
  if not public.is_methode_user() then
    raise exception 'Réservé au Bureau Méthode et aux administrateurs.' using errcode = '42501';
  end if;
  perform pg_advisory_xact_lock(hashtext('tdm_cut_stock'));
  select * into v_order from public.cut_orders where id = p_order for update;
  if not found or v_order.status <> 'ordered' then
    raise exception 'Commande introuvable ou déjà reçue.' using errcode = 'P0001';
  end if;
  for r in select section_id, sum(qty)::integer as n from public.cut_order_lines where order_id = p_order group by section_id loop
    perform public.cut_move_bruts(r.section_id, r.n, 'Réception bon ' || v_order.number);
  end loop;
  update public.cut_orders set status = 'received', received_at = now(), received_by_name = public.current_actor_name() where id = p_order;
  return jsonb_build_object('number', v_order.number);
end;
$$;

-- Annuler une commande non reçue (la ligne du planning redevient « à commander »)
create or replace function public.cut_cancel_order(p_order uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order public.cut_orders%rowtype;
begin
  if not public.is_methode_user() then
    raise exception 'Réservé au Bureau Méthode et aux administrateurs.' using errcode = '42501';
  end if;
  select * into v_order from public.cut_orders where id = p_order for update;
  if not found or v_order.status <> 'ordered' then
    raise exception 'Seule une commande pas encore reçue peut être annulée.' using errcode = 'P0001';
  end if;
  update public.cut_orders set status = 'cancelled' where id = p_order;
  if v_order.planning_id is not null then
    -- Les autres bons encore en cours restent comptés « à recevoir » : seul le manque sera recommandé
    update public.cut_planning set status = 'todo' where id = v_order.planning_id and status = 'ordered';
  end if;
  return jsonb_build_object('number', v_order.number);
end;
$$;

do $$
declare
  f text;
begin
  foreach f in array array[
    'cut_apply_plan(jsonb, text, text)', 'cut_miscut(uuid, integer)', 'cut_undo_last(uuid)',
    'cut_adjust_bruts(uuid, integer, text)', 'cut_add_chutes(uuid, jsonb)',
    'cut_create_order(jsonb, text, text, date, uuid)', 'cut_receive_order(uuid)', 'cut_cancel_order(uuid)',
    'cut_min_keep(uuid)', 'cut_used_length(integer[], numeric, numeric)'
  ] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated, service_role', f);
  end loop;
end;
$$;

-- ---------------------------------------------------------------------
-- Photos des sections et des machines (Supabase Storage, lecture publique)
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('decoupe', 'decoupe', true, 5242880, array['image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do nothing;
create policy "Découpe - lecture" on storage.objects for select to anon, authenticated using (bucket_id = 'decoupe');
create policy "Découpe - ajout" on storage.objects for insert to authenticated with check (bucket_id = 'decoupe' and public.is_methode_user());
create policy "Découpe - modification" on storage.objects for update to authenticated using (bucket_id = 'decoupe' and public.is_methode_user());
create policy "Découpe - suppression" on storage.objects for delete to authenticated using (bucket_id = 'decoupe' and public.is_methode_user());

-- ---------------------------------------------------------------------
-- Données de départ (listes de l'outil Gestion-Chute)
-- ---------------------------------------------------------------------
insert into public.cut_settings (id) values (1);
insert into public.cut_order_settings (id, delivery_address)
values (1, E'Insidix - TDM\n62 Rue Louise Drevet\n38360 Noyarey\nFrance');

insert into public.cut_sections (name, family, position) values
  ('40X40', 'profile', 10),
  ('80X40', 'profile', 20),
  ('80X80', 'profile', 30),
  ('Goulotte 40x40', 'goulotte', 40),
  ('Goulotte 40x60', 'goulotte', 50),
  ('Goulotte 40x80', 'goulotte', 60),
  ('Goulotte 60x60', 'goulotte', 70),
  ('Goulotte 60x80', 'goulotte', 80);
insert into public.cut_section_prices (section_id) select id from public.cut_sections;

insert into public.cut_machines (name, image, position) values
  ('CP3XLV2', 'cp3xl', 10),
  ('CP3V2', 'cp3', 20),
  ('CP3V1', 'cp3', 30);

insert into public.cut_machine_pieces (machine_id, section_id, length, qty, position)
select m.id, sc.id, v.length, v.qty, v.pos
from (values
  ('CP3XLV2', 'Goulotte 40x60', 850, 2, 1), ('CP3XLV2', 'Goulotte 40x60', 760, 2, 2), ('CP3XLV2', 'Goulotte 40x60', 500, 1, 3),
  ('CP3XLV2', 'Goulotte 40x60', 610, 2, 4), ('CP3XLV2', 'Goulotte 40x60', 420, 1, 5), ('CP3XLV2', 'Goulotte 40x80', 400, 4, 6),
  ('CP3XLV2', 'Goulotte 40x60', 620, 1, 7), ('CP3XLV2', 'Goulotte 40x80', 610, 1, 8), ('CP3XLV2', 'Goulotte 40x80', 1085, 1, 9),
  ('CP3XLV2', 'Goulotte 40x80', 1855, 1, 10), ('CP3XLV2', 'Goulotte 40x80', 275, 1, 11), ('CP3XLV2', 'Goulotte 40x80', 1220, 4, 12),
  ('CP3XLV2', 'Goulotte 40x40', 1140, 2, 13), ('CP3XLV2', 'Goulotte 40x60', 1710, 1, 14), ('CP3XLV2', 'Goulotte 40x80', 1140, 1, 15),
  ('CP3XLV2', 'Goulotte 40x80', 2000, 2, 16), ('CP3XLV2', 'Goulotte 40x80', 1050, 2, 17),
  ('CP3V2', 'Goulotte 40x80', 565, 1, 1), ('CP3V2', 'Goulotte 40x60', 630, 1, 2), ('CP3V2', 'Goulotte 40x60', 700, 1, 3),
  ('CP3V2', 'Goulotte 40x40', 665, 1, 4), ('CP3V2', 'Goulotte 40x60', 665, 1, 5), ('CP3V2', 'Goulotte 40x40', 800, 1, 6),
  ('CP3V2', 'Goulotte 40x60', 610, 1, 7), ('CP3V2', 'Goulotte 40x60', 1440, 2, 8), ('CP3V2', 'Goulotte 40x60', 590, 1, 9),
  ('CP3V2', 'Goulotte 40x80', 630, 1, 10), ('CP3V2', 'Goulotte 40x80', 1025, 1, 11),
  ('CP3V1', 'Goulotte 40x80', 1200, 1, 1), ('CP3V1', 'Goulotte 60x80', 405, 1, 2), ('CP3V1', 'Goulotte 60x80', 720, 1, 3),
  ('CP3V1', 'Goulotte 60x60', 685, 1, 4), ('CP3V1', 'Goulotte 40x60', 830, 1, 5), ('CP3V1', 'Goulotte 40x60', 570, 1, 6),
  ('CP3V1', 'Goulotte 60x60', 570, 1, 7), ('CP3V1', 'Goulotte 60x60', 620, 1, 8), ('CP3V1', 'Goulotte 40x80', 710, 1, 9),
  ('CP3V1', 'Goulotte 40x80', 1165, 1, 10), ('CP3V1', 'Goulotte 60x80', 2000, 1, 11), ('CP3V1', 'Goulotte 60x80', 450, 1, 12)
) as v(machine, section, length, qty, pos)
join public.cut_machines m on m.name = v.machine
join public.cut_sections sc on sc.name = v.section;
