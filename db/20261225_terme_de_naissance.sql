-- Mode prématuré : terme de naissance de l'enfant.
-- À APPLIQUER SEULEMENT APRÈS L'ACCORD D'AXEL (plan de mise en production, étape 3). Pas encore appliqué.
--
-- Ajoute une colonne vide. Aucune ligne existante n'est modifiée, aucune version de Gloups en ligne ne la lit ni ne l'écrit.
-- En jours d'aménorrhée : 154 = 22 SA, 258 = 36 SA + 6 j. Vide = né à terme, ou non renseigné.
-- lock_timeout : si la table est occupée plus de 3 secondes, la commande s'arrête sans rien changer. La relancer.
begin;
set local lock_timeout = '3s';
alter table public.children add column birth_term_days smallint
  constraint children_birth_term_days_check check (birth_term_days between 154 and 258);
comment on column public.children.birth_term_days is 'Terme de naissance en jours d''aménorrhée, seulement si né avant 37 SA (154 à 258)';
notify pgrst, 'reload schema';
commit;

-- Retour arrière. ATTENTION : efface les termes déjà saisis. À ne faire que si la colonne elle-même pose problème ;
-- pour arrêter le mode, il suffit de remettre la version précédente de l'app, la colonne vide ou pleine ne gêne personne.
-- begin; set local lock_timeout = '3s'; alter table public.children drop column birth_term_days; notify pgrst, 'reload schema'; commit;
