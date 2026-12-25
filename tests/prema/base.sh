#!/bin/bash
# Mode prématuré : essai de la migration sur une base PostgreSQL jetable, jamais sur la vraie base.
# Vérifie : lignes existantes intactes, écritures des anciennes versions inchangées, limites, droits, retour arrière.
set -u
cd "$(dirname "$0")/../.."
BIN=$(ls -d /usr/lib/postgresql/*/bin | tail -1); D=$(mktemp -d); chmod 755 "$D"; mkdir "$D/data"; chown -R postgres "$D"
run() { su postgres -s /bin/bash -c "$*"; }
run "$BIN/initdb -D $D/data -A trust >/dev/null && $BIN/pg_ctl -D $D/data -o '-p 5499 -k $D' -l $D/log -w start >/dev/null"
trap 'run "$BIN/pg_ctl -D $D/data -m immediate stop >/dev/null"; rm -rf "$D"' EXIT
q() { psql -h "$D" -p 5499 -U postgres -v ON_ERROR_STOP=1 -qAt "$@" 2>&1; }
bad=0; ok() { if [ "$2" = "$3" ]; then echo "OK  $1"; else echo "PB  $1 : « $2 » au lieu de « $3 »"; bad=1; fi; }
# Le strict nécessaire de Supabase, puis le vrai schéma de Gloups
q -c "create role anon; create role authenticated; create role service_role; create schema auth; create schema extensions; create extension pgcrypto schema extensions;
 create table auth.users(id uuid primary key, email text, raw_user_meta_data jsonb default '{}', raw_app_meta_data jsonb default '{}', created_at timestamptz default now());
 create function auth.uid() returns uuid language sql stable as \$\$ select nullif(current_setting('app.uid', true),'')::uuid \$\$;
 grant usage on schema auth, public to authenticated; alter database postgres set search_path = public, extensions;
 create publication supabase_realtime; create schema realtime; create table realtime.messages(id bigint, topic text, extension text); create function realtime.topic() returns text language sql as \$\$ select '' \$\$;" >/dev/null
q -f db/20261116220000_gloups_v1.sql > "$D/v1.log" || { tail -5 "$D/v1.log"; echo "PB  schéma v1"; exit 1; }
q -c "alter table children add column photo text; alter table children add column photo_at timestamptz; grant select, insert, update on children to authenticated;" >/dev/null
A=11111111-1111-1111-1111-111111111111; B=22222222-2222-2222-2222-222222222222; C=33333333-3333-3333-3333-333333333333
q -c "insert into auth.users(id,email) values('$A','a@x.fr'),('$B','b@x.fr'),('$C','c@x.fr'); insert into profiles(id,first_name) values('$A','A'),('$B','B'),('$C','C') on conflict do nothing;" >/dev/null
as() { local u=$1; shift; q -c "begin; set local role authenticated; set local app.uid='$u'; $*; commit;"; }
F=$(as $A "select api_v1_create_family('Test','Lou','2026-11-01',null,'#2B7262')")
[ ${#F} = 36 ] || { echo "PB  création de famille : $F"; exit 1; }
q -c "insert into family_members(family_id,user_id,role,status) values('$F','$B','proche','active');" >/dev/null
SNAP="select md5(string_agg(t::text,'|' order by id)) from (select id,family_id,first_name,color,birth_date,due_date,sex,feeding,created_at,updated_at,deleted_at,photo from children) t"
S0=$(q -c "$SNAP"); M=$(q -f db/20261225_terme_de_naissance.sql)
ok "la migration passe" "$M" ""
ok "les lignes existantes sont intactes, date de modification comprise" "$(q -c "$SNAP")" "$S0"
ok "la colonne est vide pour tous" "$(q -c "select count(*) from children where birth_term_days is not null")" 0
F2=$(as $C "select api_v1_create_family('Ancienne version','Zoé',null,'2027-02-01','#2B7262')")
ok "une ancienne version crée toujours une famille" "${#F2}" 36
ok "un parent enregistre le terme" "$(as $A "update children set birth_term_days=224 where family_id='$F' returning birth_term_days")" 224
as $A "update children set first_name='Loulou', birth_date='2026-11-02', color='#5A50A0', due_date=null where family_id='$F'" >/dev/null
ok "une ancienne version modifie la fiche sans effacer le terme" "$(q -c "select first_name||birth_term_days from children where family_id='$F'")" "Loulou224"
as $B "update children set birth_term_days=200 where family_id='$F'" >/dev/null; as $C "update children set birth_term_days=200 where family_id='$F'" >/dev/null
ok "un proche ou une autre famille ne peut pas le changer" "$(q -c "select birth_term_days from children where family_id='$F'")" 224
ok "une autre famille ne peut pas le lire" "$(as $C "select count(*) from children where family_id='$F'")" 0
for v in 153 259 0 -1; do as $A "update children set birth_term_days=$v where family_id='$F'" | grep -q children_birth_term_days_check && echo "OK  $v jours refusé" || { echo "PB  $v accepté"; bad=1; }; done
for v in 154 258; do ok "$v jours accepté" "$(as $A "update children set birth_term_days=$v where family_id='$F' returning birth_term_days")" $v; done
ok "le terme peut être retiré" "$(as $A "update children set birth_term_days=null where family_id='$F' returning coalesce(birth_term_days,-1)")" -1
ok "retour arrière" "$(q -c "begin; set local lock_timeout='3s'; alter table children drop column birth_term_days; commit;")" ""
ok "après retour arrière, tout fonctionne" "$(as $A "update children set first_name='Lou' where family_id='$F' returning first_name")" Lou
exit $bad
