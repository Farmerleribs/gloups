-- Gloups · minuteurs partagés sur l'écran verrouillé (Activités en direct iPhone)
-- Quand un parent arrête un minuteur, les iPhone des autres membres de la famille
-- sont prévenus par une notification Apple invisible (APNs) envoyée par la fonction Edge « live-activity ».
-- À appliquer APRÈS avoir déployé la fonction et rangé son secret APNS_KEY_P8.

create table public.live_activity_tokens (
  token text primary key,                                   -- jeton APNs de l'Activité (ou de démarrage à distance)
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  family_id uuid not null references public.families (id) on delete cascade,
  event_id text not null,                                   -- id du minuteur, 'day' (carte permanente) ou 'start'
  kind text not null,
  updated_at timestamptz not null default now()
);
create index live_activity_tokens_family_idx on public.live_activity_tokens (family_id, event_id);
alter table public.live_activity_tokens enable row level security;
grant select, insert, update, delete on public.live_activity_tokens to authenticated, service_role;
create policy lat_own on public.live_activity_tokens for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and private.can(family_id, 'read'));

-- Appel de la fonction Edge quand un minuteur s'arrête ou est supprimé
create extension if not exists pg_net with schema extensions;

create or replace function private.live_activity_hook()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  secret text;
begin
  if new.type not in ('sleep', 'feed.breast', 'cry') then return new; end if;
  if not (old.ended_at is null and old.deleted_at is null
          and (new.ended_at is not null or new.deleted_at is not null)) then return new; end if;
  begin
  select decrypted_secret into secret from vault.decrypted_secrets where name = 'live_hook_secret';
  if secret is null then return new; end if;
  perform net.http_post(
    url := 'https://xdyiaitqqfetcrlhtzjw.supabase.co/functions/v1/live-activity',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-gloups-hook', secret),
    body := jsonb_build_object(
      'op', case when new.ended_at is null and new.deleted_at is null then 'start' else 'end' end,
      'id', new.id, 'family_id', new.family_id, 'child_id', new.child_id, 'type', new.type,
      'side', new.data ->> 'side', 'started_at', new.started_at, 'ended_at', new.ended_at,
      'created_by', new.created_by)
  );
  exception when others then null;   -- une panne d'envoi ne doit jamais bloquer l'arrêt du minuteur
  end;
  return new;
end $$;

create trigger events_live_activity
  after update of ended_at, deleted_at on public.events
  for each row execute function private.live_activity_hook();

-- Secret partagé entre la base et la fonction, tiré au hasard et gardé dans le coffre
select vault.create_secret(encode(extensions.gen_random_bytes(32), 'hex'), 'live_hook_secret');

-- La fonction (clé service) vérifie l'en-tête reçu sans jamais lire le secret
create or replace function public.live_hook_ok(s text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from vault.decrypted_secrets where name = 'live_hook_secret' and decrypted_secret = s);
$$;
revoke all on function public.live_hook_ok(text) from public, anon, authenticated;
grant execute on function public.live_hook_ok(text) to service_role;
