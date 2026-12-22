-- Gloups · minuteurs partagés sur l'écran verrouillé (Activités en direct iPhone)
-- Quand un parent lance ou arrête un minuteur, les iPhone des autres membres de la famille
-- sont prévenus par une notification Apple invisible (APNs) envoyée par la fonction Edge « live-activity ».
-- À appliquer APRÈS avoir déployé la fonction et rangé ses secrets (APNS_KEY_P8, APNS_KEY_ID, LIVE_HOOK_SECRET).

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
create policy lat_own on public.live_activity_tokens for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and private.can(family_id, 'read'));

-- Appel de la fonction Edge quand un minuteur démarre, s'arrête ou est supprimé
create extension if not exists pg_net with schema extensions;

create or replace function private.live_activity_hook()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  secret text;
begin
  if new.type not in ('sleep', 'feed.breast', 'cry') then return new; end if;
  if not (
    (tg_op = 'INSERT' and new.ended_at is null and new.deleted_at is null)
    or (tg_op = 'UPDATE' and old.ended_at is null and old.deleted_at is null
        and (new.ended_at is not null or new.deleted_at is not null))
  ) then return new; end if;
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
  return new;
end $$;

create trigger events_live_activity
  after insert or update of ended_at, deleted_at on public.events
  for each row execute function private.live_activity_hook();

-- Le secret partagé avec la fonction (même valeur que LIVE_HOOK_SECRET dans ses secrets) :
-- select vault.create_secret('<valeur>', 'live_hook_secret');
