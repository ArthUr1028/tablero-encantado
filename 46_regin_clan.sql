-- 46 · Regin: partidas del Clan (en vivo y asíncronas)
-- DOS pasos, cada uno en su propia ejecución del editor SQL (mismo método que 44). No toca datos existentes.
-- Las runas las reparte el servidor: la semilla de cada turno nace cuando ese turno llega; nadie la ve antes ni puede repetirla.

-- ============================== PASO 1 · solo esto, ejecútalo primero ==============================
alter type public.game_variant add value if not exists 'regin';

-- ============================== PASO 2 · después, todo lo demás (en una ejecución aparte) ==============================

-- 1) Semillas de runas. La tabla no se lee directamente: solo a través de la función de abajo.
create table if not exists public.regin_tiradas (
  game_id uuid not null references public.games(id) on delete cascade,
  ply int not null,
  semilla bigint not null,
  primary key (game_id, ply)
);
alter table public.regin_tiradas enable row level security;
revoke all on public.regin_tiradas from public, anon, authenticated;

create or replace function public.regin_semillas(p_game_id uuid)
 returns table(n int, semilla bigint)
 language plpgsql security definer set search_path to 'public' as $$
declare
  g public.games%rowtype;
  v_n int;
begin
  select * into g from public.games x where x.id = p_game_id;
  if not found or auth.uid() is null or (auth.uid() is distinct from g.white_id and auth.uid() is distinct from g.black_id) then
    raise exception 'No eres jugador de esta partida.';
  end if;
  if g.variant::text <> 'regin' then return; end if;
  select count(*) into v_n from public.game_moves m where m.game_id = g.id;
  if g.status = 'en_curso' and v_n >= 2 then   -- la primera jugada de cada bando no tiene runas
    insert into public.regin_tiradas (game_id, ply, semilla) values (g.id, v_n, floor(random() * 4294967295)::bigint)
    on conflict do nothing;
  end if;
  return query select t.ply, t.semilla from public.regin_tiradas t where t.game_id = g.id and t.ply <= v_n order by t.ply;
end $$;
revoke all on function public.regin_semillas(uuid) from public, anon;
grant execute on function public.regin_semillas(uuid) to authenticated;

-- 2) Posición inicial (de 44, con una rama más).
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
  elsif new.variant::text = 'gargola' and (new.current_fen is null or new.current_fen = '') then
    new.current_fen := 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1 gg:-';
  elsif new.variant::text = 'alicia' and (new.current_fen is null or new.current_fen = '') then
    new.current_fen := 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1 al:-';
  elsif new.variant::text = 'covenants' and (new.current_fen is null or new.current_fen = '') then   -- NUEVO
    new.current_fen := 'anbrqkrbna/pppppppppp/10/10/10/10/PPPPPPPPPP/ANBRQKRBNA w - - 0 1 cv';      -- NUEVO
  elsif new.variant::text = 'regin' and (new.current_fen is null or new.current_fen = '') then   -- NUEVO
    new.current_fen := 'rbngkqbnr/ppppppppp/9/9/9/9/9/PPPPPPPPP/RNBQKGNBR w KQkq - 0 1 rg:0.0';   -- NUEVO
  end if;
  return new;
end;
$function$;

-- 3) Candado de resultados (de 42; solo cambia la línea marcada).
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
    if old.variant::text in ('gargola', 'regin')                                                                        -- en la Gárgola (Vigilia) y en Regin (profanar sin tributo) quien acaba de mover puede PERDER
       and new.result = (case when v_color = 'w' then '0-1' else '1-0' end)
       and new.winner_id is not distinct from (case when v_color = 'w' then old.black_id else old.white_id end) then
      return new;
    end if;
  end if;

  raise exception 'No puedes declarar ese resultado: solo se puede terminar la partida con tu propia jugada, rindiéndote o aceptando unas tablas.';
end $$;

-- 4) Nombre en avisos y convocatorias (de 44, con una rama más).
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
    when 'gargola' then 'The Gargoyle''s Shadow'
    when 'alicia' then 'Ghosts of Avalon'
    when 'covenants' then 'Covenants'   -- NUEVO: igual en los dos idiomas
    when 'regin' then 'Regin'   -- NUEVO
    else p_v end;
$$;

-- Verificación: debe dar true, 'Regin'
select (to_regprocedure('public.regin_semillas(uuid)') is not null) as semillas_ok, public.push_variant('regin','es') as nombre;
