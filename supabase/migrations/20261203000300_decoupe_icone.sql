-- =============================================================================
-- Découpe : icône dessinée d'une section, au choix carré ou rectangle.
-- Vide = automatique (photo de la goulotte ou dessin du profilé d'après son nom).
-- Une photo importée reste prioritaire.
-- =============================================================================
alter table public.cut_sections
  add column if not exists icon text check (icon in ('square', 'rect'));

comment on column public.cut_sections.icon is 'Icône dessinée : square (carré) ou rect (rectangle) ; vide = automatique';
