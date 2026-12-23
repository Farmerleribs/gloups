-- Gloups · carte permanente de l'écran verrouillé (app iPhone 1.2.1, build 14)
-- La même carte montre le repos ou le minuteur. L'iPhone dépose ici son contenu au repos pendant qu'un
-- minuteur tourne : à l'arrêt par un autre parent, le serveur la remet au repos au lieu de la fermer.
-- Colonne facultative : les versions précédentes de l'app ne l'envoient pas et ne changent pas de comportement.
alter table public.live_activity_tokens add column rest jsonb;
