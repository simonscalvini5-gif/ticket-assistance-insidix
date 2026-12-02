-- =====================================================================
-- TDM Tickets — Données de référence (modifiables ensuite depuis « Paramètres »)
-- Aucune adresse e-mail n'est écrite ici : les destinataires par défaut
-- sont créés par le script de démarrage à partir du fichier .env.
-- =====================================================================

-- Droits applicatifs
insert into public.permissions (code, label, description, position) values
  ('create_ticket',    'Créer des tickets',        'Signaler un problème, demander de l''aide ou proposer une amélioration', 1),
  ('view_all_tickets', 'Voir tous les tickets',    'Accès à l''espace Bureau Méthode et à tous les tickets', 2),
  ('edit_ticket',      'Modifier / traiter',       'Changer le statut, modifier le contenu, demander des infos, transférer', 3),
  ('assign_ticket',    'Assigner',                 'Choisir la personne en charge d''un ticket', 4),
  ('close_ticket',     'Clôturer / rejeter',       'Clôturer un ticket résolu ou le rejeter avec un motif', 5),
  ('delete_ticket',    'Supprimer des tickets',    'Suppression définitive (déconseillé : préférez l''archivage)', 6),
  ('view_dashboard',   'Voir le dashboard',        'Indicateurs et graphiques', 7),
  ('export_data',      'Exporter',                 'Exports Excel et PDF', 8),
  ('access_settings',  'Accéder aux paramètres',   'Rubrique « Paramètres » (peut aussi être accordé individuellement)', 9);

insert into public.role_permissions (role, permission, allowed)
select r.role, p.code,
  case
    when r.role = 'admin' then true
    when r.role = 'methode' then p.code in ('create_ticket', 'view_all_tickets', 'edit_ticket', 'assign_ticket', 'close_ticket', 'view_dashboard', 'export_data')
    else p.code in ('create_ticket')
  end
from (values ('operateur'::public.user_role), ('methode'), ('admin')) as r(role)
cross join public.permissions p;

-- Types de demande (étape 1)
insert into public.request_types (code, label, description, icon, color, is_suggestion, position) values
  ('panne_machine', 'Panne / problème machine',        'Machine arrêtée, bruit anormal, défaut',          'factory',      '#e11d48', false, 1),
  ('qualite',       'Problème qualité',                'Pièce non conforme, défaut, contrôle',           'badge-check',  '#7c3aed', false, 2),
  ('process',       'Problème process / méthode',      'Gamme, mode opératoire, flux',                   'workflow',     '#0891b2', false, 3),
  ('outillage',     'Problème outillage',              'Outil usé, cassé, manquant',                     'hammer',       '#d97706', false, 4),
  ('informatique',  'Problème informatique / logiciel','Poste, réseau, logiciel, imprimante',            'monitor-cog',  '#2563eb', false, 5),
  ('securite',      'Sécurité / ergonomie',            'Risque, presqu''accident, posture pénible',      'shield-alert', '#dc2626', false, 6),
  ('assistance',    'Demande d''assistance',           'Besoin d''aide ou d''une intervention',          'life-buoy',    '#0d9488', false, 7),
  ('suggestion',    'Suggestion d''amélioration',      'Une idée pour gagner du temps, de la qualité…', 'lightbulb',    '#16a34a', true,  8);

-- Criticité et délais cibles (minutes)
insert into public.criticality_levels (code, label, description, emoji, color, target_minutes, position) values
  ('critique', 'Critique',           'Production arrêtée ou risque sécurité',     '🔴', '#dc2626', 60,    1),
  ('haute',    'Haute',              'Production fortement dégradée',             '🟠', '#ea580c', 240,   2),
  ('moyenne',  'Moyenne',            'Gêne, contournement possible',              '🟡', '#ca8a04', 2880,  3),
  ('basse',    'Basse / Suggestion', 'Amélioration, pas d''impact immédiat',      '🟢', '#16a34a', 20160, 4);

-- Causes de résolution
insert into public.resolution_causes (label, position) values
  ('Usure / casse mécanique', 1),
  ('Défaut électrique', 2),
  ('Réglage / paramétrage', 3),
  ('Erreur de manipulation', 4),
  ('Matière / composant non conforme', 5),
  ('Outillage défectueux', 6),
  ('Méthode / mode opératoire', 7),
  ('Logiciel / informatique', 8),
  ('Manque de formation', 9),
  ('Autre', 10);

-- Trame du formulaire (champs natifs ; les champs personnalisés s'ajoutent depuis « Paramètres »)
insert into public.form_fields (key, label, help_text, placeholder, type, options, step, applies_to, position, required, visible, is_system, locked) values
  -- Étape 3 : localisation
  ('workshop_id',    'Atelier / ligne',              null, null, 'list', '[]', 'localisation', 'all', 1, true,  true, true, false),
  ('workstation_id', 'Poste',                        null, null, 'list', '[]', 'localisation', 'all', 2, false, true, true, false),
  ('machine_id',     'Machine',                      null, null, 'list', '[]', 'localisation', 'all', 3, false, true, true, false),
  ('part_reference', 'Référence pièce / OF concerné', 'Facultatif', 'Ex. : OF-24518 ou réf. 2045-B', 'text', '[]', 'localisation', 'all', 4, false, true, true, false),
  -- Étape 4 : description
  ('title',             'Titre court',                 'Quelques mots pour résumer', 'Ex. : Fuite d''huile presse 3', 'text', '[]', 'description', 'all', 1, true, true, true, true),
  ('description',       'Que se passe-t-il ?',         'Décrivez ce que vous constatez', 'Ce que je vois, ce que j''entends…', 'textarea', '[]', 'description', 'probleme', 2, true, true, true, false),
  ('started_at',        'Depuis quand ?',              'Date et heure de début', null, 'date', '[]', 'description', 'probleme', 3, false, true, true, false),
  ('frequency',         'À quelle fréquence ?',        null, null, 'list',
     '[{"value":"premiere_fois","label":"Première fois"},{"value":"occasionnel","label":"Occasionnel"},{"value":"recurrent","label":"Récurrent"},{"value":"permanent","label":"Permanent"}]',
     'description', 'probleme', 4, false, true, true, false),
  ('attempted_actions', 'Qu''avez-vous déjà essayé ?', null, 'Ex. : redémarrage, nettoyage…', 'textarea', '[]', 'description', 'probleme', 5, false, true, true, false),
  ('suggestion_current',  'Situation actuelle',        'Comment ça se passe aujourd''hui ?', null, 'textarea', '[]', 'description', 'suggestion', 6, true, true, true, false),
  ('suggestion_proposal', 'Amélioration proposée',     'Votre idée', null, 'textarea', '[]', 'description', 'suggestion', 7, true, true, true, false),
  ('suggestion_gains',    'Gain attendu',              'Plusieurs choix possibles', null, 'list',
     '[{"value":"temps","label":"Temps"},{"value":"qualite","label":"Qualité"},{"value":"securite","label":"Sécurité"},{"value":"cout","label":"Coût"}]',
     'description', 'suggestion', 8, false, true, true, false),
  -- Étape 5 : impact
  ('production_stopped', 'Production arrêtée ?',             null, null, 'boolean', '[]', 'impact', 'probleme', 1, false, true, true, false),
  ('downtime_minutes',   'Temps d''arrêt estimé (minutes)',  null, '0', 'number', '[]', 'impact', 'probleme', 2, false, true, true, false),
  ('parts_impacted',     'Pièces impactées',                 null, '0', 'number', '[]', 'impact', 'probleme', 3, false, true, true, false),
  ('parts_scrapped',     'Pièces rebutées',                  null, '0', 'number', '[]', 'impact', 'probleme', 4, false, true, true, false),
  ('people_impacted',    'Personnes impactées',              null, '0', 'number', '[]', 'impact', 'probleme', 5, false, true, true, false),
  -- Étape 6 : pièces jointes
  ('attachments', 'Photos / vidéos', 'Prenez une photo ou choisissez un fichier', null, 'photo', '[]', 'pieces_jointes', 'all', 1, false, true, true, false);

-- Modèles d'e-mails
insert into public.email_templates (key, label, description, subject, body, variables) values
  ('ticket_created', 'Nouveau ticket',
   'Envoyé aux destinataires automatiques à chaque création de ticket (photos jointes).',
   '[{CRITICITE}] {numero} – {titre}',
   E'Un nouveau ticket vient d''être créé par {createur}.\n\nNuméro : {numero}\nType : {type}\nCriticité : {criticite} (délai cible : {delai_cible})\nLocalisation : {localisation}\nProduction arrêtée : {production_arretee}\n\n{description}\n\nOuvrir le ticket : {lien}',
   array['numero', 'titre', 'type', 'criticite', 'CRITICITE', 'delai_cible', 'localisation', 'production_arretee', 'description', 'createur', 'lien', 'site']),
  ('status_changed', 'Changement de statut',
   'Envoyé au créateur du ticket quand son statut change.',
   '{numero} – Statut : {statut}',
   E'Bonjour {destinataire},\n\nLe statut de votre ticket « {titre} » est passé de « {ancien_statut} » à « {statut} ».\n{details}\n\nSuivre le ticket : {lien}',
   array['numero', 'titre', 'statut', 'ancien_statut', 'details', 'destinataire', 'auteur', 'lien', 'site']),
  ('comment_added', 'Nouveau commentaire',
   'Envoyé au créateur du ticket quand quelqu''un d''autre commente.',
   '{numero} – Nouveau commentaire de {auteur}',
   E'Bonjour {destinataire},\n\n{auteur} a commenté votre ticket « {titre} » :\n\n« {commentaire} »\n\nRépondre : {lien}',
   array['numero', 'titre', 'auteur', 'commentaire', 'destinataire', 'lien', 'site']),
  ('info_request', 'Demande d''informations',
   'Envoyé à une personne (sans compte) avec un lien sécurisé pour répondre.',
   '{numero} – Demande d''informations : {titre}',
   E'Bonjour,\n\n{message}\n\nRépondez directement via ce lien sécurisé (valable jusqu''au {expiration}) :\n{lien_reponse}\n\nMerci,\n{expediteur}',
   array['numero', 'titre', 'message', 'expediteur', 'lien_reponse', 'expiration', 'criticite', 'site']),
  ('info_received', 'Réponse reçue',
   'Envoyé à la personne qui a demandé des informations quand la réponse arrive.',
   '{numero} – Réponse de {auteur}',
   E'Bonjour {destinataire},\n\n{auteur} a répondu à votre demande d''informations sur le ticket « {titre} » :\n\n« {commentaire} »\n\nLe ticket repasse au statut « En cours ».\n\nOuvrir le ticket : {lien}',
   array['numero', 'titre', 'auteur', 'commentaire', 'destinataire', 'lien', 'site']),
  ('forward', 'Transfert de ticket',
   'Envoyé à la personne à qui le ticket est transféré (interne ou externe).',
   '[{CRITICITE}] {numero} – {titre} (transmis par {expediteur})',
   E'Bonjour,\n\n{expediteur} vous transmet le ticket {numero}.\n\n{message}\n\n— Détails du ticket —\n{resume}\n\nLien (réservé aux comptes TDM) : {lien}',
   array['numero', 'titre', 'criticite', 'CRITICITE', 'message', 'expediteur', 'resume', 'lien', 'site']),
  ('invitation', 'Invitation (nouveau compte)',
   'Envoyé à la création d''un compte pour choisir son mot de passe.',
   'Votre accès à {site}',
   E'Bonjour {prenom},\n\nUn compte a été créé pour vous sur {site}.\nCliquez sur le lien ci-dessous pour choisir votre mot de passe :\n{lien}\n\nCe lien est valable 24 heures. Passé ce délai, demandez un nouveau lien à un administrateur.',
   array['prenom', 'nom', 'email', 'lien', 'site']),
  ('password_reset', 'Réinitialisation du mot de passe',
   'Envoyé lors d''une demande « mot de passe oublié » ou d''une réinitialisation par un administrateur.',
   '{site} – Réinitialisation de votre mot de passe',
   E'Bonjour {prenom},\n\nUne réinitialisation de mot de passe a été demandée pour votre compte.\nChoisissez un nouveau mot de passe :\n{lien}\n\nSi vous n''êtes pas à l''origine de cette demande, ignorez simplement cet e-mail.',
   array['prenom', 'nom', 'email', 'lien', 'site']);

-- Réglages par défaut
insert into public.app_settings (key, value) values
  ('appearance', jsonb_build_object(
    'site_name', 'TDM Assistance',
    'welcome_message', 'Bienvenue sur l''espace tickets de l''atelier TDM. Signalez un problème ou proposez une amélioration en moins de 2 minutes.',
    'primary_color', '#2563eb',
    'logo_url', null
  )),
  ('dashboard', jsonb_build_object(
    'kpis', jsonb_build_array('open', 'critical_open', 'avg_take', 'avg_resolution', 'on_time_rate', 'downtime'),
    'charts', jsonb_build_array('timeline', 'by_type', 'by_criticality', 'by_location', 'top_recurring', 'suggestions'),
    'objectives', jsonb_build_object('on_time_rate', 90, 'avg_take_minutes', 60, 'avg_resolution_hours', 48)
  )),
  ('general', jsonb_build_object(
    'ticket_prefix', 'TDM',
    'info_request_expiry_days', 7,
    'info_request_max_uses', 3,
    'archive_after_days', 365
  ));
