-- 37 · The Throneless Queen en línea, contra el Clan: el sobre sellado
-- DOS pasos, cada uno en su propia ejecución del editor SQL (mismo método que 35_atomic_clan.sql). No toca datos existentes.

-- ============================== PASO 1 · solo esto, ejecútalo primero ==============================
alter type public.game_variant add value if not exists 'throneless';

-- ============================== PASO 2 · después, todo lo demás (en una ejecución aparte) ==============================

-- 1) Los sobres: la Proscrita de cada bando. RLS sin políticas = nadie lee ni escribe la tabla directamente.
create table if not exists public.throneless_secrets (
  game_id   uuid not null references public.games(id) on delete cascade,
  color     text not null check (color in ('w','b')),
  user_id   uuid not null,
  square    text not null check (square ~ '^[a-h][27]$'),
  chosen_at timestamptz not null default now(),
  opened_at timestamptz,
  primary key (game_id, color)
);
alter table public.throneless_secrets enable row level security;
revoke all on public.throneless_secrets from public, anon, authenticated;

-- 2) Posición inicial y reloj detenido: turn_started_at queda vacío hasta que los DOS hayan elegido.
create or replace function public.asara_fen_inicial() returns trigger
 language plpgsql
 set search_path to 'public'
as $function$
begin
  if new.variant::text = 'crazyhouse' and (new.current_fen is null or new.current_fen = '') then
    new.current_fen := 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR[] w KQkq - 0 1 zh';
  elsif new.variant::text = 'atomic' and (new.current_fen is null or new.current_fen = '') then
    new.current_fen := 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1 atomic';
  elsif new.variant::text = 'throneless' then                                                -- NUEVO
    new.current_fen := 'rnb1kbnr/pppppppp/8/8/8/8/PPPPPPPP/RNB1KBNR w KQkq - 0 1 tq:-.-';     -- NUEVO
    new.turn_started_at := null;                                                             -- NUEVO
  end if;
  return new;
end;
$function$;
drop trigger if exists asara_fen_inicial on public.games;
create trigger asara_fen_inicial before insert on public.games
  for each row execute function public.asara_fen_inicial();

-- 3) Elegir la Proscrita: una sola vez, antes de la primera jugada. Con el segundo sobre arranca el reloj.
create or replace function public.throneless_elegir(p_game_id uuid, p_square text) returns public.games
 language plpgsql security definer set search_path to 'public' as $$
declare
  v_uid uuid := auth.uid();
  g     public.games%rowtype;
  v_c   text;
begin
  if v_uid is null then raise exception 'Debes iniciar sesión'; end if;
  select * into g from public.games where id = p_game_id for update;   -- el candado ordena las dos elecciones
  if not found then raise exception 'Partida no encontrada'; end if;
  if v_uid = g.white_id then v_c := 'w';
  elsif v_uid = g.black_id then v_c := 'b';
  else raise exception 'No eres jugador de esta partida'; end if;
  if g.variant::text <> 'throneless' or g.status <> 'en_curso' or g.ply_count <> 0 then
    raise exception 'Ya no se puede elegir en esta partida';
  end if;
  if p_square is null or p_square !~ (case v_c when 'w' then '^[a-h]2$' else '^[a-h]7$' end) then
    raise exception 'Casilla no válida';
  end if;
  if exists (select 1 from public.throneless_secrets where game_id = g.id and color = v_c) then
    raise exception 'Tu sobre ya está sellado';
  end if;
  insert into public.throneless_secrets (game_id, color, user_id, square) values (g.id, v_c, v_uid, p_square);
  if (select count(*) from public.throneless_secrets where game_id = g.id) = 2 then
    update public.games set turn_started_at = now(), updated_at = now() where id = g.id returning * into g;
  end if;
  return g;
end $$;

-- 4) Leer sobres: el propio siempre; el del rival solo si ya se abrió o la partida terminó.
--    «listo» dice quién ha elegido ya, sin decir qué.
create or replace function public.throneless_sobres(p_game_id uuid)
 returns table (color text, square text, abierto boolean)
 language plpgsql security definer set search_path to 'public' as $$
#variable_conflict use_column
declare
  v_uid uuid := auth.uid();
  g     public.games%rowtype;
begin
  select * into g from public.games where id = p_game_id;
  if not found or v_uid is null or v_uid not in (g.white_id, g.black_id) then
    raise exception 'No eres jugador de esta partida';
  end if;
  return query
    select s.color,
           case when s.user_id = v_uid or s.opened_at is not null or g.status in ('finalizada','abandonada') then s.square end,
           s.opened_at is not null
    from public.throneless_secrets s where s.game_id = g.id order by s.color desc;
end $$;

revoke all on function public.throneless_elegir(uuid, text), public.throneless_sobres(uuid) from public, anon;
grant execute on function public.throneless_elegir(uuid, text), public.throneless_sobres(uuid) to authenticated;

-- 5) Sin los dos sobres no hay jugadas; y una jugada con asterisco (Q*e4, exd5*) abre el sobre de quien la hace, en el mismo acto.
create or replace function public.throneless_jugada() returns trigger
 language plpgsql security definer set search_path to 'public' as $$
begin
  if exists (select 1 from public.games where id = new.game_id and variant::text = 'throneless') then
    if (select count(*) from public.throneless_secrets where game_id = new.game_id) < 2 then
      raise exception 'Falta que los dos elijan a su Proscrita';
    end if;
    if position('*' in new.san) > 0 then
      update public.throneless_secrets set opened_at = coalesce(opened_at, now())
       where game_id = new.game_id and user_id = new.made_by;
    end if;
  end if;
  return new;
end $$;
drop trigger if exists throneless_jugada on public.game_moves;
create trigger throneless_jugada before insert on public.game_moves
  for each row execute function public.throneless_jugada();

-- 6) Antes de empezar nadie puede adjudicarse la victoria (rendirse sí se puede).
create or replace function public.throneless_sin_empezar() returns trigger
 language plpgsql security definer set search_path to 'public' as $$
begin
  if new.variant::text = 'throneless' and new.winner_id is not null and new.winner_id = auth.uid()
     and (select count(*) from public.throneless_secrets where game_id = new.id) < 2 then
    raise exception 'La partida aún no ha empezado';
  end if;
  return new;
end $$;
drop trigger if exists throneless_sin_empezar on public.games;
create trigger throneless_sin_empezar before update on public.games
  for each row execute function public.throneless_sin_empezar();

-- 7) Nombre de la variante en los avisos push y en las convocatorias.
create or replace function public.push_variant(p_v text, p_lang text) returns text
 language sql immutable as $$
  select case p_v
    when 'clasico' then case when p_lang = 'en' then 'Classic' else 'Clásico' end
    when 'maharaja' then case when p_lang = 'en' then 'Maharaja' else 'Maharajá' end
    when 'capablanca' then 'Capablanca' when 'amazonas' then 'Amazonas' when 'shatranj' then 'Shatranj'
    when 'seirawan' then 'Seirawan' when 'dark' then 'Dark Chess'
    when 'crazyhouse' then 'Asara'
    when 'atomic' then 'Atomic'
    when 'throneless' then 'The Throneless Queen'   -- NUEVO
    else p_v end;
$$;
