-- =====================================================================
-- TDM Tickets — Stockage des fichiers (Supabase Storage)
--   ticket-attachments : privé, chemin « <ticket_id>/<fichier> »
--   branding           : public (logo personnalisé)
-- =====================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('ticket-attachments', 'ticket-attachments', false, 52428800,
   array['image/*', 'video/*', 'application/pdf']),
  ('branding', 'branding', true, 5242880,
   array['image/png', 'image/jpeg', 'image/svg+xml', 'image/webp'])
on conflict (id) do nothing;

-- Pièces jointes : mêmes règles que le ticket
create policy "PJ - lecture si ticket visible" on storage.objects for select to authenticated
  using (bucket_id = 'ticket-attachments' and public.can_view_ticket(public.storage_ticket_id(name)));

create policy "PJ - ajout si ticket visible" on storage.objects for insert to authenticated
  with check (bucket_id = 'ticket-attachments' and public.can_view_ticket(public.storage_ticket_id(name)));

create policy "PJ - suppression par l'auteur ou le Bureau Méthode" on storage.objects for delete to authenticated
  using (
    bucket_id = 'ticket-attachments'
    and public.can_view_ticket(public.storage_ticket_id(name))
    and (owner_id = auth.uid()::text or public.has_permission('edit_ticket'))
  );

-- Logo : lecture publique, écriture « Paramètres »
create policy "Branding - lecture" on storage.objects for select to anon, authenticated
  using (bucket_id = 'branding');
create policy "Branding - ajout" on storage.objects for insert to authenticated
  with check (bucket_id = 'branding' and public.has_permission('access_settings'));
create policy "Branding - modification" on storage.objects for update to authenticated
  using (bucket_id = 'branding' and public.has_permission('access_settings'));
create policy "Branding - suppression" on storage.objects for delete to authenticated
  using (bucket_id = 'branding' and public.has_permission('access_settings'));
