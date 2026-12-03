-- =============================================================================
-- Espace Méthode réservé au Bureau Méthode et aux administrateurs.
-- Un opérateur ne peut avoir qu'un seul droit : créer des tickets. Il ne voit que
-- ses propres tickets et leur avancement (pas de dashboards, d'indicateurs,
-- d'exports ni de paramètres), quel que soit le réglage de la matrice des rôles.
-- =============================================================================

-- 1. Remise en conformité des données existantes
update public.role_permissions
set allowed = false
where role = 'operateur' and permission <> 'create_ticket' and allowed;

update public.profiles
set can_manage_settings = false
where role = 'operateur' and can_manage_settings;

-- 2. La matrice des rôles ne peut plus accorder un droit Méthode aux opérateurs
alter table public.role_permissions
  drop constraint if exists role_permissions_operateur_limite;
alter table public.role_permissions
  add constraint role_permissions_operateur_limite
  check (role <> 'operateur' or permission = 'create_ticket' or not allowed);

-- 3. Le droit « Paramètres » individuel est retiré automatiquement à un opérateur
create or replace function public.profiles_operateur_sans_parametres()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.role = 'operateur' then
    new.can_manage_settings := false;
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_operateur_sans_parametres on public.profiles;
create trigger profiles_operateur_sans_parametres
  before insert or update of role, can_manage_settings on public.profiles
  for each row execute function public.profiles_operateur_sans_parametres();

-- 4. Contrôle des droits utilisé par toute la sécurité (RLS)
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
        or (p.role = 'methode' and perm = 'access_settings' and p.can_manage_settings)
        or (
          (p.role <> 'operateur' or perm = 'create_ticket')
          and exists (
            select 1 from public.role_permissions rp
            where rp.role = p.role and rp.permission = perm and rp.allowed
          )
        )
      )
  );
$$;
comment on function public.has_permission(text) is
  'Vrai si l''utilisateur connecté possède le droit demandé (admin = tous les droits ; opérateur = création de tickets uniquement)';

revoke all on function public.has_permission(text) from public;
grant execute on function public.has_permission(text) to authenticated, service_role;
