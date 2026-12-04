-- 36 · The Throneless Queen en el Reto de claudIA (2.442)
-- Una sola ejecución del editor SQL. No toca datos existentes.

-- 1) La tabla de victorias solo aceptaba 8 variantes: se vuelve a crear la restricción con Throneless.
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
  check (variant = any (array['clasico','capablanca','maharaja','amazonas','seirawan','shatranj','crazyhouse','atomic','throneless','dark']));

-- 2) Función de 34_atomic_minimo.sql con la variante nueva.
create or replace function public.registrar_victoria_reto(p_claim_id uuid, p_variant text, p_color text, p_sans text[])
 returns text
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare
  v_uid   uuid := auth.uid();
  v_plies int  := coalesce(array_length(p_sans, 1), 0)
    - (case when p_sans[1] like 'tq:%' then 1 else 0 end);   -- NUEVO: el primer elemento de Throneless no es una jugada
  v_level text;
  v_min   int  := case when p_variant = 'atomic' then 6 else 20 end;   -- en Atomic las partidas son más cortas (3 jugadas por bando)
  v_n     int;
begin
  if v_uid is null or not is_club_member(v_uid) then
    raise exception 'solo para miembros del club';
  end if;
  if p_claim_id is null then
    raise exception 'falta el identificador de la victoria';
  end if;
  if p_variant not in ('clasico','capablanca','maharaja','amazonas','seirawan','shatranj','crazyhouse','atomic','throneless','dark') then   -- throneless: NUEVO
    raise exception 'variante invalida';
  end if;
  if p_color not in ('w','b') then
    raise exception 'color invalido';
  end if;
  if v_plies < v_min then   
    return 'sin_efecto';                    -- menos de 10 jugadas por bando (3 en Atomic): no cuenta
  end if;
  if v_plies > 600 then
    raise exception 'partida demasiado larga';
  end if;
  if exists (select 1 from unnest(p_sans) s where s is null or length(s) > 16) then
    raise exception 'partida invalida';
  end if;

  -- Misma tabla de niveles que el cliente (RETO_TABLE): Maharajá, Amazonas, Seirawan, Shatranj, Asara, Atomic y Dark = Club;
  -- Clásico y Capablanca = Fuerte. Si una modalidad cambia de escalón, se cambia aquí.
  v_level := case when p_variant in ('maharaja','amazonas','seirawan','shatranj','crazyhouse','atomic','throneless','dark') then 'club' else 'fuerte' end;   

  insert into reto_victorias (user_id, claim_id, variant, level, color, plies, sans)
  values (v_uid, p_claim_id, p_variant, v_level, p_color, v_plies, p_sans)
  on conflict (user_id, claim_id) do nothing;

  get diagnostics v_n = row_count;
  return case when v_n = 0 then 'ya_registrada' else 'ok' end;
end;
$function$;
