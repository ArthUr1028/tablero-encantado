-- 42 · Ghosts of Avalon: partidas del Clan (en vivo y asíncronas)
-- DOS pasos, cada uno en su propia ejecución del editor SQL (mismo método que 37 y 39). No toca datos existentes.
--
-- OJO, además de sumar Avalon, este archivo REPARA un retroceso de 39_gargola.sql: aquel archivo recreó guard_resultado a partir de
-- 20_resultado.sql y perdió el arreglo de 32_cierre_tras_sync.sql (vía C2). Sin él, en las partidas sin reloj (todas las asíncronas) el
-- mate de quien acaba de mover puede ser rechazado y la partida se queda «en_curso». Aquí guard_resultado queda como 32 + la rama de la Gárgola de 39.
-- Regla para los próximos archivos: cada función se recrea a partir de su ÚLTIMA versión (32 para guard_resultado, 40 para push_variant).

-- ============================== PASO 1 · solo esto, ejecútalo primero ==============================
alter type public.game_variant add value if not exists 'alicia';

-- ============================== PASO 2 · después, todo lo demás (en una ejecución aparte) ==============================

-- 1) Posición inicial (de 39, con una rama más).
create or replace function public.asara_fen_inicial() returns trigger
 language plpgsql
 set search_path to 'public'
as $function$
begin
  if new.variant::text = 'crazyhouse' and (new.current_fen is null or new.current_fen = '') then
    new.current_fen := 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR[] w KQkq - 0 1 zh';
  elsif new.variant::text = 'atomic' and (new.current_fen is null or new.current_fen = '') then
    new.current_fen := 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1 atomic';
  elsif new.variant::text = 'throneless' then
    new.current_fen := 'rnb1kbnr/pppppppp/8/8/8/8/PPPPPPPP/RNB1KBNR w KQkq - 0 1 tq:-.-';
    new.turn_started_at := null;
  elsif new.variant::text = 'gargola' and (new.current_fen is null or new.current_fen = '') then   -- NUEVO
    new.current_fen := 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1 gg:-';           -- NUEVO
  elsif new.variant::text = 'alicia' and (new.current_fen is null or new.current_fen = '') then   -- NUEVO
    new.current_fen := 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1 al:-';          -- NUEVO
  end if;
  return new;
end;
$function$;

-- 2) Candado del resultado: 32 (vías C y C2) + la rama de la Gárgola de 39. Avalon no necesita rama propia:
--    quien acaba de mover nunca pierde por su propia jugada (el mate se declara contra quien tiene el turno).
create or replace function public.guard_resultado() returns trigger
 language plpgsql set search_path to 'public' as $$
declare
  u uuid := auth.uid();
  v_color text;
  v_mueve text;
  v_sync boolean;
begin
  if current_user not in ('authenticated', 'anon') then return new; end if;

  -- D) La oferta de tablas solo puede quedar a nombre propio o en nulo.
  if new.draw_offered_by is distinct from old.draw_offered_by
     and new.draw_offered_by is not null and new.draw_offered_by is distinct from u then
    raise exception 'No puedes ofrecer tablas en nombre de tu rival.';
  end if;

  -- Una partida terminada no cambia de estado ni de resultado.
  if old.status in ('finalizada', 'abandonada')
     and (new.status is distinct from old.status or new.result is distinct from old.result
          or new.winner_id is distinct from old.winner_id) then
    raise exception 'La partida ya terminó: el resultado no se puede cambiar.';
  end if;

  -- ¿Este UPDATE toca el final de la partida?
  if not (new.result is distinct from old.result
          or new.winner_id is distinct from old.winner_id
          or (new.status is distinct from old.status and new.status in ('finalizada', 'abandonada'))) then
    return new;
  end if;

  if u is not distinct from old.white_id then v_color := 'w';
  elsif u is not distinct from old.black_id then v_color := 'b';
  else raise exception 'No eres jugador de esta partida.';
  end if;

  -- A) Rendirse
  if new.status = 'abandonada'
     and new.result = (case when v_color = 'w' then '0-1' else '1-0' end)
     and new.winner_id is not distinct from (case when v_color = 'w' then old.black_id else old.white_id end) then
    return new;
  end if;

  -- B) Aceptar unas tablas que ofreció el rival
  if new.status = 'finalizada' and new.result = '1/2-1/2' and new.winner_id is null
     and old.draw_offered_by is not null and old.draw_offered_by is distinct from u then
    return new;
  end if;

  -- C) Cerrar la partida con SU jugada (la fila aún no la traía: ply_count sube en 1 en su turno)
  -- C2) Lo mismo cuando trg_sync_game_after_move ya adelantó la fila: ply_count igual, y la última jugada es mía y consta en game_moves
  v_mueve := case when coalesce(old.ply_count, 0) % 2 = 0 then 'w' else 'b' end;
  v_sync := coalesce(old.ply_count, 0) > 0
        and new.ply_count is not distinct from old.ply_count
        and (case when old.ply_count % 2 = 1 then 'w' else 'b' end) = v_color
        and exists (select 1 from public.game_moves m where m.game_id = old.id and m.ply = old.ply_count and m.made_by = u);
  if new.status = 'finalizada'
     and ((new.ply_count = coalesce(old.ply_count, 0) + 1 and v_mueve = v_color) or v_sync) then
    if new.result = '1/2-1/2' and new.winner_id is null then return new; end if;
    if new.result = (case when v_color = 'w' then '1-0' else '0-1' end) and new.winner_id is not distinct from u then
      return new;
    end if;
    if old.variant::text = 'gargola'                                                                        -- de 39: en la Gárgola quien acaba de mover puede PERDER (Vigilia)
       and new.result = (case when v_color = 'w' then '0-1' else '1-0' end)
       and new.winner_id is not distinct from (case when v_color = 'w' then old.black_id else old.white_id end) then
      return new;
    end if;
  end if;

  raise exception 'No puedes declarar ese resultado: solo se puede terminar la partida con tu propia jugada, rindiéndote o aceptando unas tablas.';
end $$;

-- 3) Nombre de la variante en los avisos push y en las convocatorias (de 40, con una rama más).
create or replace function public.push_variant(p_v text, p_lang text) returns text
 language sql immutable as $$
  select case p_v
    when 'clasico' then case when p_lang = 'en' then 'Classic' else 'Clásico' end
    when 'maharaja' then case when p_lang = 'en' then 'Maharaja' else 'Maharajá' end
    when 'capablanca' then 'Capablanca' when 'amazonas' then 'Amazonas' when 'shatranj' then 'Shatranj'
    when 'seirawan' then 'Seirawan' when 'dark' then 'Dark Chess'
    when 'crazyhouse' then 'Asara'
    when 'atomic' then 'Atomic'
    when 'throneless' then 'The Throneless Queen'
    when 'gargola' then 'The Gargoyle''s Shadow'   -- NUEVO: igual en los dos idiomas
    when 'alicia' then 'Ghosts of Avalon'   -- NUEVO: igual en los dos idiomas
    else p_v end;
$$;

-- Verificación: debe dar true, true, 'Ghosts of Avalon'
select (select prosrc like '%v_sync%' and prosrc like '%gargola%' from pg_proc where proname = 'guard_resultado' and pronamespace = 'public'::regnamespace) as guard_ok,
       (select prosrc like '%al:-%' from pg_proc where proname = 'asara_fen_inicial' and pronamespace = 'public'::regnamespace) as fen_ok,
       public.push_variant('alicia','es') as nombre;
