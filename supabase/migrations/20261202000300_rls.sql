-- =====================================================================
-- TDM Tickets — Sécurité au niveau des lignes (RLS)
-- Règle d'or : un opérateur ne voit que ses tickets ;
-- Bureau Méthode et administrateurs voient tout (droit view_all_tickets).
-- Toute écriture est contrôlée ici, côté base, quel que soit le client.
-- =====================================================================

alter table public.workshops               enable row level security;
alter table public.workstations            enable row level security;
alter table public.machines                enable row level security;
alter table public.request_types           enable row level security;
alter table public.criticality_levels      enable row level security;
alter table public.resolution_causes       enable row level security;
alter table public.profiles                enable row level security;
alter table public.permissions             enable row level security;
alter table public.role_permissions        enable row level security;
alter table public.form_fields             enable row level security;
alter table public.ticket_counters         enable row level security;
alter table public.tickets                 enable row level security;
alter table public.ticket_events           enable row level security;
alter table public.ticket_comments         enable row level security;
alter table public.ticket_attachments      enable row level security;
alter table public.info_requests           enable row level security;
alter table public.contacts                enable row level security;
alter table public.notification_recipients enable row level security;
alter table public.email_templates         enable row level security;
alter table public.app_settings            enable row level security;
alter table public.audit_log               enable row level security;

-- ---------------------------------------------------------------------
-- Listes paramétrables : lecture pour tout compte actif, écriture « Paramètres »
-- ---------------------------------------------------------------------
do $$
declare
  t text;
begin
  foreach t in array array[
    'workshops', 'workstations', 'machines', 'request_types',
    'criticality_levels', 'resolution_causes', 'form_fields', 'permissions', 'role_permissions'
  ] loop
    execute format('create policy %I on public.%I for select to authenticated using (public.is_active_user())', t || '_select', t);
    execute format('create policy %I on public.%I for insert to authenticated with check (public.has_permission(''access_settings''))', t || '_insert', t);
    execute format('create policy %I on public.%I for update to authenticated using (public.has_permission(''access_settings'')) with check (public.has_permission(''access_settings''))', t || '_update', t);
    execute format('create policy %I on public.%I for delete to authenticated using (public.has_permission(''access_settings''))', t || '_delete', t);
  end loop;
end;
$$;

-- La matrice des droits ne peut être modifiée que par un administrateur
drop policy role_permissions_insert on public.role_permissions;
drop policy role_permissions_update on public.role_permissions;
drop policy role_permissions_delete on public.role_permissions;
create policy role_permissions_insert on public.role_permissions for insert to authenticated with check (public.is_admin());
create policy role_permissions_update on public.role_permissions for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy role_permissions_delete on public.role_permissions for delete to authenticated using (public.is_admin());

drop policy permissions_insert on public.permissions;
drop policy permissions_update on public.permissions;
drop policy permissions_delete on public.permissions;

-- ---------------------------------------------------------------------
-- Profils
-- Lecture : tout compte actif (noms affichés dans l'historique, l'assignation…)
-- Modification : droit « Paramètres » (garde-fous supplémentaires dans profiles_guard)
-- Création / suppression : uniquement côté serveur via l'API d'administration.
-- ---------------------------------------------------------------------
create policy profiles_select on public.profiles for select to authenticated
  using (id = auth.uid() or public.is_active_user());
create policy profiles_update on public.profiles for update to authenticated
  using (public.has_permission('access_settings'))
  with check (public.has_permission('access_settings'));

-- ---------------------------------------------------------------------
-- Tickets
-- ---------------------------------------------------------------------
create policy tickets_select on public.tickets for select to authenticated
  using (
    public.is_active_user()
    and (created_by = auth.uid() or assigned_to = auth.uid() or public.has_permission('view_all_tickets'))
  );

create policy tickets_insert on public.tickets for insert to authenticated
  with check (public.has_permission('create_ticket') and created_by = auth.uid());

create policy tickets_update on public.tickets for update to authenticated
  using (
    public.can_view_ticket(id)
    and (
      public.has_permission('edit_ticket')
      or public.has_permission('assign_ticket')
      or public.has_permission('close_ticket')
      or public.has_permission('access_settings')
    )
  )
  with check (public.is_active_user());

create policy tickets_delete on public.tickets for delete to authenticated
  using (public.has_permission('delete_ticket'));

-- Historique : lecture si le ticket est visible ; écriture limitée à certains événements
create policy ticket_events_select on public.ticket_events for select to authenticated
  using (public.can_view_ticket(ticket_id));
create policy ticket_events_insert on public.ticket_events for insert to authenticated
  with check (
    public.can_view_ticket(ticket_id)
    and type in ('info_requested', 'forwarded')
    and public.has_permission('edit_ticket')
  );

-- Commentaires : toute personne qui voit le ticket peut commenter
create policy ticket_comments_select on public.ticket_comments for select to authenticated
  using (public.can_view_ticket(ticket_id));
create policy ticket_comments_insert on public.ticket_comments for insert to authenticated
  with check (public.can_view_ticket(ticket_id));

-- Pièces jointes
create policy ticket_attachments_select on public.ticket_attachments for select to authenticated
  using (public.can_view_ticket(ticket_id));
create policy ticket_attachments_insert on public.ticket_attachments for insert to authenticated
  with check (public.can_view_ticket(ticket_id));
create policy ticket_attachments_delete on public.ticket_attachments for delete to authenticated
  using (public.can_view_ticket(ticket_id) and (uploaded_by = auth.uid() or public.has_permission('edit_ticket')));

-- Demandes d'informations (le jeton en clair n'est jamais stocké)
create policy info_requests_select on public.info_requests for select to authenticated
  using (public.can_view_ticket(ticket_id) and public.has_permission('edit_ticket'));
create policy info_requests_insert on public.info_requests for insert to authenticated
  with check (public.can_view_ticket(ticket_id) and public.has_permission('edit_ticket'));
create policy info_requests_update on public.info_requests for update to authenticated
  using (public.can_view_ticket(ticket_id) and public.has_permission('edit_ticket'))
  with check (public.has_permission('edit_ticket'));

-- ---------------------------------------------------------------------
-- Carnet de contacts : lecture pour le traitement des tickets, écriture « Paramètres »
-- ---------------------------------------------------------------------
create policy contacts_select on public.contacts for select to authenticated
  using (public.has_permission('edit_ticket') or public.has_permission('access_settings'));
create policy contacts_insert on public.contacts for insert to authenticated
  with check (public.has_permission('access_settings') or public.has_permission('edit_ticket'));
create policy contacts_update on public.contacts for update to authenticated
  using (public.has_permission('access_settings')) with check (public.has_permission('access_settings'));
create policy contacts_delete on public.contacts for delete to authenticated
  using (public.has_permission('access_settings'));

-- Destinataires et modèles d'e-mails : « Paramètres » uniquement
create policy notification_recipients_all on public.notification_recipients for all to authenticated
  using (public.has_permission('access_settings')) with check (public.has_permission('access_settings'));
create policy email_templates_select on public.email_templates for select to authenticated
  using (public.has_permission('access_settings'));
create policy email_templates_update on public.email_templates for update to authenticated
  using (public.has_permission('access_settings')) with check (public.has_permission('access_settings'));

-- Réglages : l'apparence est publique (page de connexion), le reste réservé aux comptes
create policy app_settings_select_public on public.app_settings for select to anon, authenticated
  using (key = 'appearance' or (auth.uid() is not null and public.is_active_user()));
create policy app_settings_update on public.app_settings for update to authenticated
  using (public.has_permission('access_settings')) with check (public.has_permission('access_settings'));

-- Journal des actions : lecture « Paramètres », écriture par déclencheurs uniquement
create policy audit_log_select on public.audit_log for select to authenticated
  using (public.has_permission('access_settings'));

-- ticket_counters : aucune politique => inaccessible hors fonctions internes.

-- ---------------------------------------------------------------------
-- Droits d'exécution des fonctions exposées
-- ---------------------------------------------------------------------
revoke all on function public.has_permission(text) from public;
grant execute on function public.has_permission(text) to authenticated, service_role;
revoke all on function public.can_view_ticket(uuid) from public;
grant execute on function public.can_view_ticket(uuid) to authenticated, service_role;
