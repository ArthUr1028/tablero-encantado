-- 44 · Covenants: partidas del Clan (en vivo y asíncronas)
-- DOS pasos, cada uno en su propia ejecución del editor SQL (mismo método que 42). No toca datos existentes.
-- No toca el candado de resultados: en Covenants quien acaba de mover nunca pierde por su propia jugada.

-- ============================== PASO 1 · solo esto, ejecútalo primero ==============================
alter type public.game_variant add value if not exists 'covenants';

-- ============================== PASO 2 · después, todo lo demás (en una ejecución aparte) ==============================

-- 1) Posición inicial (de 42, con una rama más).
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
  end if;
  return new;
end;
$function$;

-- 2) Nombre de la variante en los avisos push y en las convocatorias (de 42, con una rama más).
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
    else p_v end;
$$;

-- Verificación: debe dar true, 'Covenants'
select (select prosrc like '%PPPPPPPPPP%' from pg_proc where proname = 'asara_fen_inicial' and pronamespace = 'public'::regnamespace) as fen_ok,
       public.push_variant('covenants','es') as nombre;
