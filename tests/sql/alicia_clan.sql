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
\echo '=== ESTADO REAL EN PRODUCCIÓN (hasta 40): partida sin reloj, el trigger de sincronía ya adelantó ply_count a 1 y las blancas cierran con su mate ==='
insert into games (id, variant, mode, status, white_id, black_id, ply_count, current_fen) values ('00000000-0000-0000-0000-0000000000c1','clasico','asincrona','en_curso','11111111-1111-1111-1111-111111111111','22222222-2222-2222-2222-222222222222',1,'x');
insert into game_moves (game_id, ply, san, made_by, fen_after) values ('00000000-0000-0000-0000-0000000000c1',1,'e4','11111111-1111-1111-1111-111111111111','x');
set role authenticated; set request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
update games set status='finalizada', result='1-0', winner_id=white_id where id='00000000-0000-0000-0000-0000000000c1';
reset role;
select 'ANTES de 42 (esperado: sigue en_curso, el cierre fue rechazado)' as nota, status from games where id='00000000-0000-0000-0000-0000000000c1';

\echo '=== se aplica 42 ==='
\i 42_alicia_clan.sql

\echo '--- A. el mismo cierre ahora SÍ pasa (esperado: finalizada 1-0)'
set role authenticated; set request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
update games set status='finalizada', result='1-0', winner_id=white_id where id='00000000-0000-0000-0000-0000000000c1';
reset role;
select status, result from games where id='00000000-0000-0000-0000-0000000000c1';

\echo '--- B. aceptar un reto de Avalon crea la partida con su FEN (esperado: al:-)'
insert into game_challenges (id, created_by, invited_id, variant, mode, creator_color) values ('00000000-0000-0000-0000-0000000000a1','11111111-1111-1111-1111-111111111111','22222222-2222-2222-2222-222222222222','alicia','tiempo_real','blancas');
set role authenticated; set request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222';
select public.respond_challenge('00000000-0000-0000-0000-0000000000a1', true) is not null as partida_creada;
reset role;
select current_fen, status from games where variant::text = 'alicia';

\echo '--- C. Avalon, vía clásica (la fila aún no trae la jugada): las blancas cierran con su mate subiendo ply_count (esperado: finalizada 1-0)'
update games set ply_count = 0 where variant::text='alicia';
set role authenticated; set request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
update games set status='finalizada', result='1-0', winner_id=white_id, ply_count=1 where variant::text='alicia';
reset role;
select status, result from games where variant::text='alicia';

\echo '--- D. Avalon: negras, tras la jugada 2 ya sincronizada, cierran con su mate (C2) (esperado: finalizada 0-1)'
insert into games (id, variant, mode, status, white_id, black_id, ply_count, current_fen) values ('00000000-0000-0000-0000-0000000000c2','alicia','asincrona','en_curso','11111111-1111-1111-1111-111111111111','22222222-2222-2222-2222-222222222222',2,'x');
insert into game_moves (game_id, ply, san, made_by, fen_after) values ('00000000-0000-0000-0000-0000000000c2',2,'e5','22222222-2222-2222-2222-222222222222','x');
set role authenticated; set request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222';
update games set status='finalizada', result='0-1', winner_id=black_id where id='00000000-0000-0000-0000-0000000000c2';
reset role;
select status, result from games where id='00000000-0000-0000-0000-0000000000c2';

\echo '--- E. Avalon: nadie puede declararse la derrota con su propia jugada ni dar la victoria a quien no la hizo (deben fallar los dos)'
insert into games (id, variant, mode, status, white_id, black_id, ply_count, current_fen) values ('00000000-0000-0000-0000-0000000000c3','alicia','asincrona','en_curso','11111111-1111-1111-1111-111111111111','22222222-2222-2222-2222-222222222222',0,'x');
set role authenticated; set request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
update games set status='finalizada', result='0-1', winner_id=black_id, ply_count=1 where id='00000000-0000-0000-0000-0000000000c3';
set request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222';
update games set status='finalizada', result='0-1', winner_id=black_id, ply_count=1 where id='00000000-0000-0000-0000-0000000000c3';
reset role;
select status from games where id='00000000-0000-0000-0000-0000000000c3';

\echo '--- F. la Gárgola conserva su Vigilia: las blancas, con su jugada, entregan la victoria a negras (esperado: finalizada 0-1)'
insert into games (id, variant, mode, status, white_id, black_id, ply_count, current_fen) values ('00000000-0000-0000-0000-0000000000c4','gargola','asincrona','en_curso','11111111-1111-1111-1111-111111111111','22222222-2222-2222-2222-222222222222',0,'x');
set role authenticated; set request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
update games set status='finalizada', result='0-1', winner_id=black_id, ply_count=1 where id='00000000-0000-0000-0000-0000000000c4';
reset role;
select status, result from games where id='00000000-0000-0000-0000-0000000000c4';

\echo '--- G. en Clásico declararse la derrota sigue prohibido (debe fallar)'
insert into games (id, variant, mode, status, white_id, black_id, ply_count, current_fen) values ('00000000-0000-0000-0000-0000000000c5','clasico','asincrona','en_curso','11111111-1111-1111-1111-111111111111','22222222-2222-2222-2222-222222222222',0,'x');
set role authenticated; set request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
update games set status='finalizada', result='0-1', winner_id=black_id, ply_count=1 where id='00000000-0000-0000-0000-0000000000c5';
reset role;
select status from games where id='00000000-0000-0000-0000-0000000000c5';

\echo '--- H. nombres en los avisos (esperado: Ghosts of Avalon x2, The Gargoyle''s Shadow conservado)'
select push_variant('alicia','es') as av_es, push_variant('alicia','en') as av_en, push_variant('gargola','es') as gg;
