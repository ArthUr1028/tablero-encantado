-- 39 · La Vigilia de la Gárgola: partidas del Clan (en vivo y asíncronas) y Reto de claudIA
-- DOS pasos, cada uno en su propia ejecución del editor SQL (mismo método que 35 y 37). No toca datos existentes.

-- ============================== PASO 1 · solo esto, ejecútalo primero ==============================
alter type public.game_variant add value if not exists 'gargola';

-- ============================== PASO 2 · después, todo lo demás (en una ejecución aparte) ==============================

-- 1) Posición inicial (misma función y disparador de 37_throneless_clan.sql, con una rama más).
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
  end if;
  return new;
end;
$function$;

-- 2) Candado del resultado (20_resultado.sql). La Vigilia hace que quien acaba de mover PIERDA si deja al rival sin jugadas,
--    así que con su propia jugada un jugador puede ahora dar la victoria al rival (solo le perjudica a él).
create or replace function public.guard_resultado() returns trigger
 language plpgsql set search_path to 'public' as $$
declare
  u uuid := auth.uid();
  v_color text;
  v_mueve text;
begin
  if current_user not in ('authenticated', 'anon') then return new; end if;

  if new.draw_offered_by is distinct from old.draw_offered_by
     and new.draw_offered_by is not null and new.draw_offered_by is distinct from u then
    raise exception 'No puedes ofrecer tablas en nombre de tu rival.';
  end if;

  if old.status in ('finalizada', 'abandonada')
     and (new.status is distinct from old.status or new.result is distinct from old.result
          or new.winner_id is distinct from old.winner_id) then
    raise exception 'La partida ya terminó: el resultado no se puede cambiar.';
  end if;

  if not (new.result is distinct from old.result
          or new.winner_id is distinct from old.winner_id
          or (new.status is distinct from old.status and new.status in ('finalizada', 'abandonada'))) then
    return new;
  end if;

  if u is not distinct from old.white_id then v_color := 'w';
  elsif u is not distinct from old.black_id then v_color := 'b';
  else raise exception 'No eres jugador de esta partida.';
  end if;

  if new.status = 'abandonada'
     and new.result = (case when v_color = 'w' then '0-1' else '1-0' end)
     and new.winner_id is not distinct from (case when v_color = 'w' then old.black_id else old.white_id end) then
    return new;
  end if;

  if new.status = 'finalizada' and new.result = '1/2-1/2' and new.winner_id is null
     and old.draw_offered_by is not null and old.draw_offered_by is distinct from u then
    return new;
  end if;

  v_mueve := case when coalesce(old.ply_count, 0) % 2 = 0 then 'w' else 'b' end;
  if new.status = 'finalizada' and new.ply_count = coalesce(old.ply_count, 0) + 1 and v_mueve = v_color then
    if new.result = '1/2-1/2' and new.winner_id is null then return new; end if;
    if new.result = (case when v_color = 'w' then '1-0' else '0-1' end) and new.winner_id is not distinct from u then
      return new;
    end if;
    if old.variant::text = 'gargola'                                                                        -- NUEVO
       and new.result = (case when v_color = 'w' then '0-1' else '1-0' end)                                  -- NUEVO
       and new.winner_id is not distinct from (case when v_color = 'w' then old.black_id else old.white_id end) then  -- NUEVO
      return new;                                                                                            -- NUEVO
    end if;
  end if;

  raise exception 'No puedes declarar ese resultado: solo se puede terminar la partida con tu propia jugada, rindiéndote o aceptando unas tablas.';
end $$;

-- 3) Nombre de la variante en los avisos push y en las convocatorias.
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
    when 'gargola' then case when p_lang = 'en' then 'The Vigil of the Gargoyle' else 'La Gárgola' end   -- NUEVO
    else p_v end;
$$;

-- 4) Reto de claudIA: la tabla de victorias y la función admiten la variante.
do $$
declare r record;
begin
  for r in
    select conname from pg_constraint
    where conrelid = 'public.reto_victorias'::regclass and contype = 'c'
      and pg_get_constraintdef(oid) ilike '%variant%'
  loop
    execute format('alter table public.reto_victorias drop constraint %I', r.conname);
  end loop;
end $$;

alter table public.reto_victorias
  add constraint reto_victorias_variant_check
  check (variant = any (array['clasico','capablanca','maharaja','amazonas','seirawan','shatranj','crazyhouse','atomic','throneless','dark','gargola']));

create or replace function public.registrar_victoria_reto(p_claim_id uuid, p_variant text, p_color text, p_sans text[])
 returns text
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare
  v_uid   uuid := auth.uid();
  v_plies int  := coalesce(array_length(p_sans, 1), 0)
    - (case when p_sans[1] like 'tq:%' then 1 else 0 end);
  v_level text;
  v_min   int  := case when p_variant = 'atomic' then 6 when p_variant = 'gargola' then 12 else 20 end;   -- NUEVO: gargola
  v_n     int;
begin
  if v_uid is null or not is_club_member(v_uid) then
    raise exception 'solo para miembros del club';
  end if;
  if p_claim_id is null then
    raise exception 'falta el identificador de la victoria';
  end if;
  if p_variant not in ('clasico','capablanca','maharaja','amazonas','seirawan','shatranj','crazyhouse','atomic','throneless','dark','gargola') then   -- NUEVO
    raise exception 'variante invalida';
  end if;
  if p_color not in ('w','b') then
    raise exception 'color invalido';
  end if;
  if v_plies < v_min then
    return 'sin_efecto';
  end if;
  if v_plies > 600 then
    raise exception 'partida demasiado larga';
  end if;
  if exists (select 1 from unnest(p_sans) s where s is null or length(s) > 16) then
    raise exception 'partida invalida';
  end if;

  v_level := case when p_variant in ('maharaja','amazonas','seirawan','shatranj','crazyhouse','atomic','throneless','dark','gargola') then 'club' else 'fuerte' end;   -- NUEVO

  insert into reto_victorias (user_id, claim_id, variant, level, color, plies, sans)
  values (v_uid, p_claim_id, p_variant, v_level, p_color, v_plies, p_sans)
  on conflict (user_id, claim_id) do nothing;

  get diagnostics v_n = row_count;
  return case when v_n = 0 then 'ya_registrada' else 'ok' end;
end;
$function$;
