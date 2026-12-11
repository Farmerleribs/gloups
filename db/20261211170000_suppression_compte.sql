-- Suppression de compte depuis l'app (exigence App Store 5.1.1(v)).
-- Supprime le compte de la personne connectée.
-- Les familles dont elle est le seul membre actif sont supprimées avec toutes leurs données.
-- Les familles partagées restent pour les autres membres ; ses saisies y restent, sans auteur.
-- Une famille qui a un paiement enregistré n'est pas supprimée (payments : on delete restrict) :
-- dans ce cas la fonction s'arrête avant de toucher au compte.

create or replace function public.api_v1_delete_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then
    raise exception 'non autorisé' using errcode = '42501';
  end if;

  delete from public.families f
  where exists (select 1 from public.family_members m where m.family_id = f.id and m.user_id = uid)
    and not exists (select 1 from public.family_members m where m.family_id = f.id and m.user_id <> uid and m.status = 'active');

  delete from auth.users where id = uid;
end;
$$;

revoke all on function public.api_v1_delete_account() from public, anon;
grant execute on function public.api_v1_delete_account() to authenticated;
