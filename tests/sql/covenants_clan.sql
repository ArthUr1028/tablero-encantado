\set ON_ERROR_STOP 0
-- Ghosts of Avalon en el Clan (42). Reproduce además el retroceso de 39 sobre el arreglo de 32 y comprueba que 42 lo repara.
create table reto_victorias (id bigserial primary key, user_id uuid, claim_id uuid, variant text, level text, color text, plies int, sans text[], created_at timestamptz default now(), unique (user_id, claim_id));
create function is_club_member(u uuid) returns boolean language sql as $$ select true $$;
create function push_variant(p_v text, p_lang text) returns text language sql immutable as $$ select p_v $$;
\i 24_reto_shatranj_dark.sql
\i 20_resultado.sql
\i 31_asara.sql
\i 32_cierre_tras_sync.sql
\i 39_gargola.sql
\i 40_gargola_nombre.sql
\i 42_alicia_clan.sql
\i 44_covenants_clan.sql
\i 44_covenants_clan.sql

\echo '--- A. aceptar un reto de Covenants crea la partida con su FEN 10x8 (esperado: termina en cv)'
insert into game_challenges (id, created_by, invited_id, variant, mode, creator_color) values ('00000000-0000-0000-0000-0000000000a1','11111111-1111-1111-1111-111111111111','22222222-2222-2222-2222-222222222222','covenants','tiempo_real','blancas');
set role authenticated; set request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222';
select public.respond_challenge('00000000-0000-0000-0000-0000000000a1', true) is not null as partida_creada;
reset role;
select current_fen, status from games where variant::text = 'covenants';
\echo '--- B. quien mueve gana con su jugada (esperado: finalizada 1-0); C. nadie se declara derrotado con la suya (debe fallar)'
update games set ply_count = 0 where variant::text='covenants';
set role authenticated; set request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
update games set status='finalizada', result='1-0', winner_id=white_id, ply_count=1 where variant::text='covenants';
reset role;
select status, result from games where variant::text='covenants';
insert into games (id, variant, mode, status, white_id, black_id, ply_count, current_fen) values ('00000000-0000-0000-0000-0000000000c3','covenants','asincrona','en_curso','11111111-1111-1111-1111-111111111111','22222222-2222-2222-2222-222222222222',0,'x');
set role authenticated; set request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
update games set status='finalizada', result='0-1', winner_id=black_id, ply_count=1 where id='00000000-0000-0000-0000-0000000000c3';
reset role;
select status from games where id='00000000-0000-0000-0000-0000000000c3';
\echo '--- D. nombres en los avisos'
select push_variant('covenants','es') as cv, push_variant('alicia','es') as av, push_variant('gargola','es') as gg;
