-- 40 · La variante pasa a llamarse «The Gargoyle's Shadow» en los avisos. Una sola ejecución; no toca datos.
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
    else p_v end;
$$;

select public.push_variant('gargola','es') as es, public.push_variant('gargola','en') as en;
