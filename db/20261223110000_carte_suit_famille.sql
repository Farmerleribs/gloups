-- Gloups · la carte de l'écran verrouillé suit ce que note l'autre parent (app iPhone 1.2.1, build 15)
-- Avant : la fonction « live-activity » n'était appelée qu'à l'arrêt d'un minuteur.
-- Maintenant : aussi au lancement d'un minuteur, à chaque repas, et quand l'un d'eux est corrigé ou supprimé.
-- À appliquer AVANT la version 3 de la fonction, qui lit la colonne child_id (la version 2 ignore l'opération « change »).

-- Enfant montré par la carte. Vide pour les versions précédentes de l'app, dont rien ne change.
alter table public.live_activity_tokens add column child_id uuid references public.children (id) on delete cascade;

create or replace function private.live_activity_hook()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  secret text;
  stopped boolean := false;
begin
  begin
  if tg_op = 'UPDATE' then
    stopped := new.type in ('sleep', 'feed.breast', 'cry') and old.ended_at is null and old.deleted_at is null
      and (new.ended_at is not null or new.deleted_at is not null);
    if not stopped and (new.type, new.child_id, new.started_at, new.ended_at, new.deleted_at, new.data)
      is not distinct from (old.type, old.child_id, old.started_at, old.ended_at, old.deleted_at, old.data) then return new; end if;
  end if;
  if not stopped then
    if not (new.type in ('sleep', 'feed.breast', 'feed.bottle', 'feed.pump') or (new.type = 'note' and new.data ->> 'kind' = 'solid')) then return new; end if;
    if new.source = 'import' then return new; end if;
    if not exists (select 1 from public.live_activity_tokens t where t.family_id = new.family_id and t.child_id is not null) then return new; end if;
  end if;
  select decrypted_secret into secret from vault.decrypted_secrets where name = 'live_hook_secret';
  if secret is null then return new; end if;
  perform net.http_post(
    url := 'https://xdyiaitqqfetcrlhtzjw.supabase.co/functions/v1/live-activity',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-gloups-hook', secret),
    body := jsonb_build_object(
      'op', case when stopped then 'end' else 'change' end,
      'id', new.id, 'family_id', new.family_id, 'child_id', new.child_id, 'type', new.type,
      'side', new.data ->> 'side', 'started_at', new.started_at, 'ended_at', new.ended_at,
      'created_by', new.created_by,
      -- Saisie faite dans l'app iPhone ou sur sa carte : cet iPhone-là a déjà mis sa carte à jour lui-même
      'app_user', case when coalesce(nullif(current_setting('request.headers', true), '')::jsonb ->> 'origin', '') = 'capacitor://localhost'
          or coalesce(nullif(current_setting('request.headers', true), '')::jsonb ->> 'user-agent', '') like '%CFNetwork%'
        then auth.uid() end)
  );
  exception when others then null;   -- une panne d'envoi ne doit jamais bloquer une saisie
  end;
  return new;
end $$;

drop trigger events_live_activity on public.events;
create trigger events_live_activity
  after insert or update on public.events
  for each row execute function private.live_activity_hook();
