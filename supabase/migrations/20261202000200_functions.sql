-- =====================================================================
-- TDM Tickets — Fonctions et déclencheurs
--   * contrôle des droits (has_permission, can_view_ticket)
--   * création automatique du profil à la création d'un compte
--   * numérotation TDM-AAAA-0001, échéances, horodatages de statut
--   * journal d'historique des tickets et journal des paramètres
--   * protection du dernier administrateur
-- =====================================================================

-- ---------------------------------------------------------------------
-- Droits
-- ---------------------------------------------------------------------
create or replace function public.has_permission(perm text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles p
    where p.id = auth.uid()
      and p.active
      and (
        p.role = 'admin'
        or (perm = 'access_settings' and p.can_manage_settings)
        or exists (
          select 1 from public.role_permissions rp
          where rp.role = p.role and rp.permission = perm and rp.allowed
        )
      )
  );
$$;
comment on function public.has_permission(text) is 'Vrai si l''utilisateur connecté possède le droit demandé (admin = tous les droits)';

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin' and active);
$$;

create or replace function public.is_active_user()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.profiles where id = auth.uid() and active);
$$;

create or replace function public.can_view_ticket(tid uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.tickets t
    where t.id = tid
      and public.is_active_user()
      and (t.created_by = auth.uid() or t.assigned_to = auth.uid() or public.has_permission('view_all_tickets'))
  );
$$;
comment on function public.can_view_ticket(uuid) is 'Vrai si l''utilisateur connecté peut voir le ticket (créateur, assigné ou droit « voir tous les tickets »)';

-- Nom lisible de la personne qui agit (utilisateur connecté, personne extérieure ou « Système »)
create or replace function public.current_actor_name()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    (select nullif(trim(first_name || ' ' || last_name), '') from public.profiles where id = auth.uid()),
    (select email from public.profiles where id = auth.uid()),
    nullif(current_setting('app.actor_name', true), ''),
    'Système'
  );
$$;

create or replace function public.current_actor_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select id from public.profiles where id = auth.uid();
$$;

-- Extrait l'identifiant du ticket du chemin de stockage « <ticket_id>/<fichier> »
create or replace function public.storage_ticket_id(object_name text)
returns uuid
language plpgsql
immutable
as $$
declare
  first_part text := split_part(object_name, '/', 1);
begin
  if first_part ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    return first_part::uuid;
  end if;
  return null;
end;
$$;

-- ---------------------------------------------------------------------
-- Horodatage générique
-- ---------------------------------------------------------------------
create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger email_templates_touch before update on public.email_templates
  for each row execute function public.touch_updated_at();
create trigger app_settings_touch before update on public.app_settings
  for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------------
-- Profils : création automatique et garde-fous
-- ---------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  meta jsonb := coalesce(new.raw_app_meta_data, '{}'::jsonb);
  v_role public.user_role;
begin
  begin
    v_role := coalesce(nullif(meta ->> 'role', ''), 'operateur')::public.user_role;
  exception when invalid_text_representation then
    v_role := 'operateur';
  end;

  insert into public.profiles (id, email, first_name, last_name, role, workshop_id, can_manage_settings)
  values (
    new.id,
    lower(new.email),
    coalesce(meta ->> 'first_name', ''),
    coalesce(meta ->> 'last_name', ''),
    v_role,
    nullif(meta ->> 'workshop_id', '')::uuid,
    coalesce((meta ->> 'can_manage_settings')::boolean, false)
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Mise à jour côté authentification :
--  * synchronise l'e-mail ;
--  * applique le rôle initial (l'API d'administration enregistre app_metadata
--    juste après l'insertion du compte).
create or replace function public.handle_user_update()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  meta jsonb := coalesce(new.raw_app_meta_data, '{}'::jsonb);
  v_role public.user_role;
begin
  if new.email is distinct from old.email then
    update public.profiles set email = lower(new.email) where id = new.id;
  end if;

  if not (coalesce(old.raw_app_meta_data, '{}'::jsonb) ? 'role') and meta ? 'role' then
    begin
      v_role := (meta ->> 'role')::public.user_role;
    exception when invalid_text_representation then
      v_role := 'operateur';
    end;
    update public.profiles set
      role                = v_role,
      first_name          = coalesce(meta ->> 'first_name', first_name),
      last_name           = coalesce(meta ->> 'last_name', last_name),
      workshop_id         = coalesce(nullif(meta ->> 'workshop_id', '')::uuid, workshop_id),
      can_manage_settings = coalesce((meta ->> 'can_manage_settings')::boolean, can_manage_settings)
    where id = new.id;
  end if;
  return new;
end;
$$;

create trigger on_auth_user_updated
  after update of email, raw_app_meta_data on auth.users
  for each row execute function public.handle_user_update();

create or replace function public.profiles_guard()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  other_admins integer;
  is_session boolean := auth.uid() is not null;
begin
  if tg_op = 'UPDATE' then
    new.updated_at := now();
    new.email := lower(new.email);

    -- Seuls les administrateurs peuvent accorder/retirer le rôle admin ou le droit « Paramètres »,
    -- et modifier un compte administrateur.
    if is_session and not public.is_admin() then
      if old.role = 'admin' or new.role = 'admin' then
        raise exception 'Seul un administrateur peut modifier un compte administrateur.' using errcode = '42501';
      end if;
      if new.can_manage_settings is distinct from old.can_manage_settings then
        raise exception 'Seul un administrateur peut accorder le droit « Paramètres ».' using errcode = '42501';
      end if;
    end if;

    -- Un utilisateur ne peut pas se désactiver ni changer son propre rôle.
    if is_session and new.id = auth.uid()
       and (new.role is distinct from old.role or new.active is distinct from old.active) then
      raise exception 'Vous ne pouvez pas modifier votre propre rôle ni désactiver votre propre compte.' using errcode = '42501';
    end if;

    if old.role = 'admin' and old.active and (new.role <> 'admin' or not new.active) then
      select count(*) into other_admins from public.profiles
      where role = 'admin' and active and id <> old.id;
      if other_admins = 0 then
        raise exception 'Impossible : il doit toujours rester au moins un administrateur actif.' using errcode = 'P0001';
      end if;
    end if;
    return new;
  end if;

  if tg_op = 'DELETE' then
    if old.role = 'admin' and old.active then
      select count(*) into other_admins from public.profiles
      where role = 'admin' and active and id <> old.id;
      if other_admins = 0 then
        raise exception 'Impossible de supprimer le dernier administrateur.' using errcode = 'P0001';
      end if;
    end if;
    return old;
  end if;

  return new;
end;
$$;

create trigger profiles_guard_update before update on public.profiles
  for each row execute function public.profiles_guard();
create trigger profiles_guard_delete before delete on public.profiles
  for each row execute function public.profiles_guard();

-- ---------------------------------------------------------------------
-- Tickets : numérotation, échéance, contrôle des droits par champ
-- ---------------------------------------------------------------------
create or replace function public.tickets_before_insert()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_year   integer;
  v_seq    integer;
  v_prefix text;
  v_target integer;
begin
  -- Une session utilisateur ne peut pas forcer les champs de traitement.
  if auth.uid() is not null then
    new.created_by          := auth.uid();
    new.created_at          := now();
    new.status              := 'nouveau';
    new.assigned_to         := null;
    new.taken_at            := null;
    new.resolved_at         := null;
    new.closed_at           := null;
    new.rejection_reason    := null;
    new.resolution_cause_id := null;
    new.resolution_action   := null;
    new.time_spent_minutes  := null;
    new.archived            := false;
    new.number              := null;
  end if;

  new.created_at := coalesce(new.created_at, now());
  new.updated_at := new.created_at;

  if new.created_by_name is null and new.created_by is not null then
    select coalesce(nullif(trim(first_name || ' ' || last_name), ''), email)
      into new.created_by_name
      from public.profiles where id = new.created_by;
  end if;

  if coalesce(new.number, '') = '' then
    v_year := extract(year from new.created_at at time zone 'Europe/Paris')::integer;
    select coalesce(nullif(upper(regexp_replace(value ->> 'ticket_prefix', '[^A-Za-z0-9]', '', 'g')), ''), 'TDM')
      into v_prefix from public.app_settings where key = 'general';
    v_prefix := coalesce(v_prefix, 'TDM');

    insert into public.ticket_counters as c (year, last_value) values (v_year, 1)
    on conflict (year) do update set last_value = c.last_value + 1
    returning last_value into v_seq;

    new.number := v_prefix || '-' || v_year || '-' || lpad(v_seq::text, 4, '0');
  end if;

  select target_minutes into v_target from public.criticality_levels where id = new.criticality_id;
  new.target_minutes := v_target;
  new.due_at := new.created_at + make_interval(mins => coalesce(v_target, 0));

  if not new.production_stopped then
    new.downtime_minutes := coalesce(new.downtime_minutes, 0);
  end if;

  return new;
end;
$$;

create trigger tickets_before_insert before insert on public.tickets
  for each row execute function public.tickets_before_insert();

create or replace function public.tickets_before_update()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_target integer;
  content_changed boolean;
begin
  -- Champs jamais modifiables
  new.id         := old.id;
  new.number     := old.number;
  new.created_at := old.created_at;
  new.created_by_name := coalesce(new.created_by_name, old.created_by_name);
  if auth.uid() is not null then
    new.created_by := old.created_by;
  end if;

  content_changed :=
       new.request_type_id is distinct from old.request_type_id
    or new.criticality_id is distinct from old.criticality_id
    or new.workshop_id is distinct from old.workshop_id
    or new.workstation_id is distinct from old.workstation_id
    or new.machine_id is distinct from old.machine_id
    or new.part_reference is distinct from old.part_reference
    or new.title is distinct from old.title
    or new.description is distinct from old.description
    or new.started_at is distinct from old.started_at
    or new.frequency is distinct from old.frequency
    or new.attempted_actions is distinct from old.attempted_actions
    or new.suggestion_current is distinct from old.suggestion_current
    or new.suggestion_proposal is distinct from old.suggestion_proposal
    or new.suggestion_gains is distinct from old.suggestion_gains
    or new.suggestion_gain_details is distinct from old.suggestion_gain_details
    or new.production_stopped is distinct from old.production_stopped
    or new.downtime_minutes is distinct from old.downtime_minutes
    or new.parts_impacted is distinct from old.parts_impacted
    or new.parts_scrapped is distinct from old.parts_scrapped
    or new.people_impacted is distinct from old.people_impacted
    or new.custom_fields is distinct from old.custom_fields
    or new.resolution_cause_id is distinct from old.resolution_cause_id
    or new.resolution_action is distinct from old.resolution_action
    or new.time_spent_minutes is distinct from old.time_spent_minutes;

  -- Contrôle des droits champ par champ (sessions utilisateur uniquement)
  if auth.uid() is not null then
    if new.assigned_to is distinct from old.assigned_to and not public.has_permission('assign_ticket') then
      raise exception 'Vous n''avez pas le droit d''assigner un ticket.' using errcode = '42501';
    end if;
    if new.status is distinct from old.status then
      if new.status in ('cloture', 'rejete') and not public.has_permission('close_ticket') then
        raise exception 'Vous n''avez pas le droit de clôturer ou rejeter un ticket.' using errcode = '42501';
      end if;
      if new.status not in ('cloture', 'rejete') and not public.has_permission('edit_ticket') then
        raise exception 'Vous n''avez pas le droit de changer le statut d''un ticket.' using errcode = '42501';
      end if;
    end if;
    if content_changed and not public.has_permission('edit_ticket') then
      raise exception 'Vous n''avez pas le droit de modifier ce ticket.' using errcode = '42501';
    end if;
    if new.archived is distinct from old.archived
       and not (public.has_permission('edit_ticket') or public.has_permission('access_settings')) then
      raise exception 'Vous n''avez pas le droit d''archiver un ticket.' using errcode = '42501';
    end if;
  end if;

  -- Horodatages liés au statut
  if new.status is distinct from old.status then
    if old.status = 'nouveau' and new.taken_at is null then
      new.taken_at := now();
    end if;

    if new.status = 'resolu' then
      if new.resolved_at is null or new.resolved_at is not distinct from old.resolved_at then
        new.resolved_at := now();
      end if;
      new.closed_at := null;
    elsif new.status = 'cloture' then
      new.resolved_at := coalesce(new.resolved_at, now());
      new.closed_at := now();
    elsif new.status = 'rejete' then
      new.closed_at := now();
    else
      -- Réouverture ou retour en traitement
      new.resolved_at := null;
      new.closed_at := null;
    end if;

    if new.status <> 'rejete' then
      new.rejection_reason := null;
    end if;
  end if;

  -- Nouvelle criticité => nouvelle échéance
  if new.criticality_id is distinct from old.criticality_id then
    select target_minutes into v_target from public.criticality_levels where id = new.criticality_id;
    new.target_minutes := v_target;
    new.due_at := new.created_at + make_interval(mins => coalesce(v_target, 0));
  end if;

  new.updated_at := now();
  return new;
end;
$$;

create trigger tickets_before_update before update on public.tickets
  for each row execute function public.tickets_before_update();

-- ---------------------------------------------------------------------
-- Historique automatique des tickets
-- ---------------------------------------------------------------------
create or replace function public.tickets_after_insert()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.ticket_events (ticket_id, actor_id, actor_name, type, data, created_at)
  values (
    new.id,
    new.created_by,
    coalesce(new.created_by_name, public.current_actor_name()),
    'created',
    jsonb_build_object('number', new.number, 'status', new.status),
    new.created_at
  );
  return new;
end;
$$;

create trigger tickets_after_insert after insert on public.tickets
  for each row execute function public.tickets_after_insert();

create or replace function public.tickets_after_update()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor_id   uuid := public.current_actor_id();
  v_actor_name text := public.current_actor_name();
  v_type       text;
  v_data       jsonb;
  v_fields     text[] := '{}';
  v_name       text;
begin
  -- Statut
  if new.status is distinct from old.status then
    v_type := case
      when new.status = 'resolu' then 'resolved'
      when new.status = 'rejete' then 'rejected'
      when old.status in ('resolu', 'cloture', 'rejete') and new.status not in ('cloture', 'rejete') then 'reopened'
      else 'status_changed'
    end;
    v_data := jsonb_build_object('from', old.status, 'to', new.status);
    if new.status = 'resolu' then
      v_data := v_data || jsonb_build_object(
        'cause', (select label from public.resolution_causes where id = new.resolution_cause_id),
        'action', new.resolution_action,
        'time_spent_minutes', new.time_spent_minutes
      );
    elsif new.status = 'rejete' then
      v_data := v_data || jsonb_build_object('reason', new.rejection_reason);
    end if;
    insert into public.ticket_events (ticket_id, actor_id, actor_name, type, data)
    values (new.id, v_actor_id, v_actor_name, v_type, v_data);
  end if;

  -- Assignation
  if new.assigned_to is distinct from old.assigned_to then
    select coalesce(nullif(trim(first_name || ' ' || last_name), ''), email) into v_name
    from public.profiles where id = new.assigned_to;
    insert into public.ticket_events (ticket_id, actor_id, actor_name, type, data)
    values (new.id, v_actor_id, v_actor_name, 'assigned',
            jsonb_build_object('assignee_id', new.assigned_to, 'assignee_name', v_name));
  end if;

  -- Archivage
  if new.archived is distinct from old.archived then
    insert into public.ticket_events (ticket_id, actor_id, actor_name, type, data)
    values (new.id, v_actor_id, v_actor_name, 'archived', jsonb_build_object('archived', new.archived));
  end if;

  -- Modifications de contenu (hors champs de résolution déjà journalisés avec le statut)
  if new.request_type_id is distinct from old.request_type_id then v_fields := v_fields || 'Type de demande'; end if;
  if new.criticality_id is distinct from old.criticality_id then v_fields := v_fields || 'Criticité'; end if;
  if new.workshop_id is distinct from old.workshop_id
     or new.workstation_id is distinct from old.workstation_id
     or new.machine_id is distinct from old.machine_id then v_fields := v_fields || 'Localisation'; end if;
  if new.part_reference is distinct from old.part_reference then v_fields := v_fields || 'Référence pièce / OF'; end if;
  if new.title is distinct from old.title then v_fields := v_fields || 'Titre'; end if;
  if new.description is distinct from old.description
     or new.attempted_actions is distinct from old.attempted_actions
     or new.started_at is distinct from old.started_at
     or new.frequency is distinct from old.frequency
     or new.suggestion_current is distinct from old.suggestion_current
     or new.suggestion_proposal is distinct from old.suggestion_proposal
     or new.suggestion_gains is distinct from old.suggestion_gains
     or new.suggestion_gain_details is distinct from old.suggestion_gain_details then v_fields := v_fields || 'Description'; end if;
  if new.production_stopped is distinct from old.production_stopped
     or new.downtime_minutes is distinct from old.downtime_minutes
     or new.parts_impacted is distinct from old.parts_impacted
     or new.parts_scrapped is distinct from old.parts_scrapped
     or new.people_impacted is distinct from old.people_impacted then v_fields := v_fields || 'Impact'; end if;
  if new.custom_fields is distinct from old.custom_fields then v_fields := v_fields || 'Champs complémentaires'; end if;
  if new.status is not distinct from old.status
     and (new.resolution_cause_id is distinct from old.resolution_cause_id
          or new.resolution_action is distinct from old.resolution_action
          or new.time_spent_minutes is distinct from old.time_spent_minutes) then
    v_fields := v_fields || 'Résolution';
  end if;

  if array_length(v_fields, 1) > 0 then
    v_data := jsonb_build_object('fields', to_jsonb(v_fields));
    if new.criticality_id is distinct from old.criticality_id then
      v_data := v_data || jsonb_build_object(
        'criticality_from', (select label from public.criticality_levels where id = old.criticality_id),
        'criticality_to', (select label from public.criticality_levels where id = new.criticality_id)
      );
    end if;
    insert into public.ticket_events (ticket_id, actor_id, actor_name, type, data)
    values (new.id, v_actor_id, v_actor_name, 'updated', v_data);
  end if;

  return new;
end;
$$;

create trigger tickets_after_update after update on public.tickets
  for each row execute function public.tickets_after_update();

-- Pièces jointes ajoutées après la création : journalisées
create or replace function public.ticket_attachments_after_insert()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  t public.tickets%rowtype;
begin
  select * into t from public.tickets where id = new.ticket_id;
  -- Les fichiers joints pendant la création du ticket ne génèrent pas d'événement séparé.
  if new.uploaded_by is not distinct from t.created_by and now() - t.created_at < interval '15 minutes' then
    return new;
  end if;
  insert into public.ticket_events (ticket_id, actor_id, actor_name, type, data)
  values (new.ticket_id, public.current_actor_id(), coalesce(new.uploaded_by_name, public.current_actor_name()),
          'attachment', jsonb_build_object('file_name', new.file_name, 'mime_type', new.mime_type));
  return new;
end;
$$;

create trigger ticket_attachments_after_insert after insert on public.ticket_attachments
  for each row execute function public.ticket_attachments_after_insert();

-- Commentaires / pièces jointes / événements : auteur imposé par le serveur
create or replace function public.stamp_author()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is not null then
    if tg_table_name = 'ticket_comments' then
      new.author_id := auth.uid();
      new.author_name := public.current_actor_name();
      new.is_external := false;
      new.author_email := (select email from public.profiles where id = auth.uid());
      new.created_at := now();
    elsif tg_table_name = 'ticket_attachments' then
      new.uploaded_by := auth.uid();
      new.uploaded_by_name := public.current_actor_name();
      new.created_at := now();
    elsif tg_table_name = 'ticket_events' then
      new.actor_id := auth.uid();
      new.actor_name := public.current_actor_name();
      new.created_at := now();
    elsif tg_table_name = 'info_requests' then
      new.requested_by := auth.uid();
      new.requested_by_name := public.current_actor_name();
      new.use_count := 0;
      new.answered_at := null;
      new.created_at := now();
    end if;
  end if;
  return new;
end;
$$;

create trigger ticket_comments_stamp before insert on public.ticket_comments
  for each row execute function public.stamp_author();
create trigger ticket_attachments_stamp before insert on public.ticket_attachments
  for each row execute function public.stamp_author();
create trigger ticket_events_stamp before insert on public.ticket_events
  for each row execute function public.stamp_author();
create trigger info_requests_stamp before insert on public.info_requests
  for each row execute function public.stamp_author();

-- ---------------------------------------------------------------------
-- Réponse d'une personne extérieure via lien sécurisé (sans compte)
-- Appelée uniquement côté serveur (clé service_role).
-- ---------------------------------------------------------------------
create or replace function public.submit_info_response(p_token_hash text, p_body text)
returns table (ticket_id uuid, ticket_number text, ticket_title text, requested_by uuid, recipient_email text, recipient_name text)
language plpgsql
security definer
set search_path = public
as $$
declare
  r public.info_requests%rowtype;
  v_author text;
begin
  if p_body is null or char_length(trim(p_body)) = 0 then
    raise exception 'La réponse est vide.' using errcode = 'P0001';
  end if;

  select * into r from public.info_requests where token_hash = p_token_hash for update;
  if not found or r.revoked or r.expires_at < now() or r.use_count >= r.max_uses then
    raise exception 'Ce lien n''est plus valide (expiré ou déjà utilisé).' using errcode = 'P0001';
  end if;

  v_author := coalesce(nullif(trim(r.recipient_name), ''), r.recipient_email);
  perform set_config('app.actor_name', v_author || ' (externe)', true);

  update public.info_requests
     set use_count = use_count + 1, answered_at = now()
   where id = r.id;

  insert into public.ticket_comments (ticket_id, author_name, author_email, is_external, body)
  values (r.ticket_id, v_author, r.recipient_email, true, left(trim(p_body), 5000));

  update public.tickets set status = 'en_cours'
   where id = r.ticket_id and status = 'en_attente_infos';

  return query
    select t.id, t.number, t.title, r.requested_by, r.recipient_email, r.recipient_name
    from public.tickets t where t.id = r.ticket_id;
end;
$$;

revoke all on function public.submit_info_response(text, text) from public, anon, authenticated;
grant execute on function public.submit_info_response(text, text) to service_role;

-- ---------------------------------------------------------------------
-- Journal des paramètres (qui a modifié quel paramètre et quand)
-- ---------------------------------------------------------------------
create or replace function public.audit_changes()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_old  jsonb := case when tg_op in ('UPDATE', 'DELETE') then to_jsonb(old) else null end;
  v_new  jsonb := case when tg_op in ('INSERT', 'UPDATE') then to_jsonb(new) else null end;
  v_row  jsonb := coalesce(v_new, v_old);
  v_id   text;
  v_diff jsonb;
begin
  -- Les opérations techniques (clé service_role) sont journalisées explicitement par le serveur.
  if auth.uid() is null then
    return coalesce(new, old);
  end if;

  v_id := coalesce(v_row ->> 'id', v_row ->> 'key', (v_row ->> 'role') || ':' || (v_row ->> 'permission'));

  if tg_op = 'UPDATE' then
    select jsonb_object_agg(n.key, jsonb_build_object('avant', v_old -> n.key, 'apres', n.value))
      into v_diff
      from jsonb_each(v_new) n
     where n.key not in ('updated_at', 'created_at')
       and (v_old -> n.key) is distinct from n.value;
    if v_diff is null then
      return new;
    end if;
  elsif tg_op = 'INSERT' then
    v_diff := v_new - 'created_at' - 'updated_at';
  else
    v_diff := v_old - 'created_at' - 'updated_at';
  end if;

  insert into public.audit_log (actor_id, actor_name, action, entity, entity_id, details)
  values (
    public.current_actor_id(),
    public.current_actor_name(),
    case tg_op when 'INSERT' then 'création' when 'UPDATE' then 'modification' else 'suppression' end,
    tg_table_name,
    v_id,
    jsonb_build_object('libelle', coalesce(v_row ->> 'label', v_row ->> 'name', v_row ->> 'email', v_row ->> 'key', v_id), 'changements', v_diff)
  );
  return coalesce(new, old);
end;
$$;

do $$
declare
  t text;
begin
  foreach t in array array[
    'workshops', 'workstations', 'machines', 'request_types', 'criticality_levels',
    'resolution_causes', 'form_fields', 'role_permissions', 'contacts',
    'notification_recipients', 'email_templates', 'app_settings', 'profiles'
  ] loop
    execute format(
      'create trigger %I after insert or update or delete on public.%I for each row execute function public.audit_changes()',
      t || '_audit', t
    );
  end loop;
end;
$$;
