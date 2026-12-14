\set ON_ERROR_STOP 0
create table reto_victorias (id bigserial primary key, user_id uuid, claim_id uuid, variant text check (variant in ('clasico','capablanca','maharaja','amazonas','seirawan')),
  level text, color text, plies int, sans text[], created_at timestamptz default now(), unique (user_id, claim_id));
create function is_club_member(u uuid) returns boolean language sql as $$ select true $$;
create function push_variant(p_v text, p_lang text) returns text language sql immutable as $$ select p_v $$;
\i 24_reto_shatranj_dark.sql
\i 20_resultado.sql
\i 31_asara.sql
\i 39_gargola.sql
\echo '--- 1. aceptar un reto de Gargola crea la partida con su FEN (esperado: gg:-)'
insert into game_challenges (id, created_by, invited_id, variant, mode, creator_color) values ('00000000-0000-0000-0000-0000000000a1','11111111-1111-1111-1111-111111111111','22222222-2222-2222-2222-222222222222','gargola','tiempo_real','blancas');
set role authenticated; set request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222';
select public.respond_challenge('00000000-0000-0000-0000-0000000000a1', true) is not null as partida_creada;
reset role;
select current_fen, status from games where variant::text = 'gargola';
\echo '--- 2. la Vigilia: el rival no puede declararla fuera de turno (debe fallar)'
set role authenticated; set request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222';
update games set status='finalizada', result='1-0', winner_id=white_id, ply_count=1 where variant::text='gargola';
\echo '--- 3. blancas, con su jugada, entregan la victoria a negras (esperado: UPDATE 1 y 0-1)'
set request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
update games set status='finalizada', result='0-1', winner_id=black_id, ply_count=1 where variant::text='gargola';
reset role;
select status, result, winner_id = black_id as gana_negras from games where variant::text='gargola';
\echo '--- 4. en clasico eso sigue prohibido (debe fallar)'
insert into games (variant, mode, status, white_id, black_id) values ('clasico','tiempo_real','en_curso','11111111-1111-1111-1111-111111111111','22222222-2222-2222-2222-222222222222');
set role authenticated; set request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
update games set status='finalizada', result='0-1', winner_id=black_id, ply_count=1 where variant::text='clasico';
reset role;
\echo '--- 5. Reto: 12 medias jugadas cuentan (ok, club); 10 no (sin_efecto)'
set request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222';
select public.registrar_victoria_reto('00000000-0000-0000-0000-0000000000b1', 'gargola', 'w', (select array_agg('e4^e6'::text) from generate_series(1,12)));
select public.registrar_victoria_reto('00000000-0000-0000-0000-0000000000b2', 'gargola', 'w', (select array_agg('e4^e6'::text) from generate_series(1,10)));
select variant, level, plies from reto_victorias where variant = 'gargola';
select push_variant('gargola','es'), push_variant('gargola','en');
\i 40_gargola_nombre.sql
