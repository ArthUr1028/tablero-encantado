-- 43 · Covenants en el Reto de claudIA (2.601)
-- Una sola ejecución del editor SQL. No toca datos existentes. SOLO el Reto: la partida en línea de Covenants tendrá su propia migración.
-- Hay que ejecutarla ANTES de unir la rama `covenants` a `main`: sin ella el servidor rechaza la victoria («variante invalida») y la insignia queda pendiente en el celular.
-- Covenants anota cada víctima (p. ej. «Df1xb1,d1,f1,h1»), así que sus jugadas admiten hasta 48 caracteres.

-- 1) Reto de claudIA: la tabla de victorias y la función admiten la variante.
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
  check (variant = any (array['clasico','capablanca','maharaja','amazonas','seirawan','shatranj','crazyhouse','atomic','throneless','dark','gargola','alicia','covenants']));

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
  v_min   int  := case when p_variant = 'atomic' then 6 when p_variant in ('gargola','alicia','covenants') then 12 else 20 end;   -- NUEVO: covenants, como la Gárgola y Avalon
  v_n     int;
begin
  if v_uid is null or not is_club_member(v_uid) then
    raise exception 'solo para miembros del club';
  end if;
  if p_claim_id is null then
    raise exception 'falta el identificador de la victoria';
  end if;
  if p_variant not in ('clasico','capablanca','maharaja','amazonas','seirawan','shatranj','crazyhouse','atomic','throneless','dark','gargola','alicia','covenants') then   -- NUEVO: covenants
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
  if exists (select 1 from unnest(p_sans) s where s is null or length(s) > (case when p_variant = 'covenants' then 48 else 16 end)) then
    raise exception 'partida invalida';
  end if;

  v_level := case when p_variant in ('maharaja','amazonas','seirawan','shatranj','crazyhouse','atomic','throneless','dark','gargola','alicia','covenants') then 'club' else 'fuerte' end;   -- NUEVO: covenants

  insert into reto_victorias (user_id, claim_id, variant, level, color, plies, sans)
  values (v_uid, p_claim_id, p_variant, v_level, p_color, v_plies, p_sans)
  on conflict (user_id, claim_id) do nothing;

  get diagnostics v_n = row_count;
  return case when v_n = 0 then 'ya_registrada' else 'ok' end;
end;
$function$;
