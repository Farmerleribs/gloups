-- File des mails écrits à l'avance (presse, associations, sites pour parents), envoyés par la fonction « mail-libre ».
-- Un mail par passage. S'arrête seule si deux envois ont échoué dans les trois derniers jours. Aucun contact dans ce dépôt.
create table if not exists private.mails_libres (
  id bigint generated always as identity primary key, dest text not null, objet text not null, texte text not null,
  src text not null, due_at timestamptz not null, request_id bigint, requested_at timestamptz);
alter table private.mails_libres add column if not exists statut text;
create unique index if not exists mails_libres_dest_unique on private.mails_libres (lower(dest)) where dest <> 'contact@gloups.info';
create or replace function private.mails_libres_tick() returns void language plpgsql security definer set search_path to '' as $f$
declare q record; rid bigint;
begin
  update private.mails_libres m set statut = case when r.status_code = 200 then 'envoyé' else 'erreur' end
    from net._http_response r where r.id = m.request_id and m.statut is null;
  if (select count(*) from private.mails_libres where statut = 'erreur' and requested_at > now() - interval '3 days') >= 2 then return; end if;
  for q in select * from private.mails_libres where request_id is null and due_at <= now() order by due_at limit 1 for update skip locked loop
    select net.http_post(
      url := 'https://xdyiaitqqfetcrlhtzjw.supabase.co/functions/v1/mail-libre',
      body := jsonb_build_object('to', q.dest, 'objet', q.objet, 'texte', q.texte, 'src', q.src),
      headers := jsonb_build_object('Content-Type', 'application/json', 'x-outreach-key',
        (select decrypted_secret from vault.decrypted_secrets where name = 'outreach_key')),
      timeout_milliseconds := 60000) into rid;
    update private.mails_libres set request_id = rid, requested_at = now() where id = q.id;
  end loop;
end $f$;
select cron.schedule('mails-libres', '*/5 8-16 * * 1-5', 'select private.mails_libres_tick()');
