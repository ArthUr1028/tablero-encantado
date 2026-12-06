\set ON_ERROR_STOP off
\set w '11111111-1111-1111-1111-111111111111'
\set b '22222222-2222-2222-2222-222222222222'
\set g '33333333-3333-3333-3333-333333333333'
insert into games (id, white_id, black_id, variant, status, turn_started_at, time_control_initial_seconds)
  values (:'g', :'w', :'b', 'throneless', 'en_curso', now(), 300);
\echo '--- reloj detenido y FEN (esperado: t | tq:-.-)'
select turn_started_at is null, right(current_fen, 6) from games;
set role authenticated;
set request.jwt.claim.sub = :'w';
\echo '--- ERROR esperado x3: jugar sin sobres, adjudicarse la victoria, casilla ajena'
insert into game_moves (game_id, made_by, ply, san) values (:'g', :'w', 1, 'e4');
update games set status='finalizada', winner_id=:'w' where id=:'g';
select ply_count from throneless_elegir(:'g', 'd7');
select turn_started_at is null as sigue_parado from throneless_elegir(:'g', 'e2');
\echo '--- ERROR esperado x2: cambiar la elección y leer la tabla'
select ply_count from throneless_elegir(:'g', 'd2');
select * from throneless_secrets;
set request.jwt.claim.sub = :'b';
\echo '--- negras antes de elegir: ve que blancas eligió, no qué (w | vacío | f)'
select * from throneless_sobres(:'g');
select turn_started_at is not null as arranco from throneless_elegir(:'g', 'd7');
\echo '--- ERROR esperado: jugar en nombre del rival'
insert into game_moves (game_id, made_by, ply, san) values (:'g', :'w', 99, 'x') ;
set request.jwt.claim.sub = :'w';
insert into game_moves (game_id, made_by, ply, san) values (:'g', :'w', 1, 'e4');
set request.jwt.claim.sub = :'b';
\echo '--- sigue sellado (w vacío)'
select * from throneless_sobres(:'g');
set request.jwt.claim.sub = :'w';
insert into game_moves (game_id, made_by, ply, san) values (:'g', :'w', 3, 'Q*e4');
set request.jwt.claim.sub = :'b';
\echo '--- abierto (w e2 t)'
select * from throneless_sobres(:'g');
set request.jwt.claim.sub = :'w';
\echo '--- blancas no ve d7; tras terminar sí'
select * from throneless_sobres(:'g');
update games set status='finalizada', result='0-1', winner_id=:'b' where id=:'g';
select * from throneless_sobres(:'g');
set request.jwt.claim.sub = '44444444-4444-4444-4444-444444444444';
\echo '--- ERROR esperado: un tercero'
select * from throneless_sobres(:'g');
