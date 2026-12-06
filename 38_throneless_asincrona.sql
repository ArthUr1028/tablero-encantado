-- 38 · The Throneless Queen asíncrona: cada quien sella su Proscrita antes de SU primera jugada (2.472)
-- Se corre en UNA ejecución del editor SQL (después de 37_throneless_clan.sql). No toca datos.
-- Partidas en vivo / con reloj: igual que antes (los dos sobres antes de la primera jugada).
-- Partidas asíncronas (games.async_days no nulo): las blancas sellan y mueven; las negras sellan cuando les toca, antes de su jugada.
-- La primera jugada blanca no puede capturar nada, así que no hay riesgo de capturar una Proscrita aún no elegida.

create or replace function public.throneless_elegir(p_game_id uuid, p_square text) returns public.games
 language plpgsql security definer set search_path to 'public' as $$
declare
  v_uid uuid := auth.uid();
  g     public.games%rowtype;
  v_c   text;
begin
  if v_uid is null then raise exception 'Debes iniciar sesión'; end if;
  select * into g from public.games where id = p_game_id for update;
  if not found then raise exception 'Partida no encontrada'; end if;
  if v_uid = g.white_id then v_c := 'w';
  elsif v_uid = g.black_id then v_c := 'b';
  else raise exception 'No eres jugador de esta partida'; end if;
  if g.variant::text <> 'throneless' or g.status <> 'en_curso'
     or g.ply_count > (case when g.async_days is not null and v_c = 'b' then 1 else 0 end) then
    raise exception 'Ya no se puede elegir en esta partida';
  end if;
  if p_square is null or p_square !~ (case v_c when 'w' then '^[a-h]2$' else '^[a-h]7$' end) then
    raise exception 'Casilla no válida';
  end if;
  if exists (select 1 from public.throneless_secrets where game_id = g.id and color = v_c) then
    raise exception 'Tu sobre ya está sellado';
  end if;
  insert into public.throneless_secrets (game_id, color, user_id, square) values (g.id, v_c, v_uid, p_square);
  -- Solo en vivo: con el segundo sobre arranca el reloj. En asíncronas el turno ya corre y no se toca.
  if g.async_days is null and (select count(*) from public.throneless_secrets where game_id = g.id) = 2 then
    update public.games set turn_started_at = now(), updated_at = now() where id = g.id returning * into g;
  end if;
  return g;
end $$;

create or replace function public.throneless_jugada() returns trigger
 language plpgsql security definer set search_path to 'public' as $$
declare
  v_async public.games.async_days%type;
begin
  if exists (select 1 from public.games where id = new.game_id and variant::text = 'throneless') then
    select async_days into v_async from public.games where id = new.game_id;
    if v_async is null then
      if (select count(*) from public.throneless_secrets where game_id = new.game_id) < 2 then
        raise exception 'Falta que los dos elijan a su Proscrita';
      end if;
    elsif not exists (select 1 from public.throneless_secrets where game_id = new.game_id and user_id = new.made_by) then
      raise exception 'Elige tu Proscrita antes de mover';
    end if;
    if position('*' in new.san) > 0 then
      update public.throneless_secrets set opened_at = coalesce(opened_at, now())
       where game_id = new.game_id and user_id = new.made_by;
    end if;
  end if;
  return new;
end $$;
