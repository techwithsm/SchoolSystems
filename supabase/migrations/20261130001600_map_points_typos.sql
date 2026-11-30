-- =============================================================================
-- Migration 16: the map finds the same institutions as the list
-- -----------------------------------------------------------------------------
--   The list falls back to similar names when no name contains every word of
--   the query ('manhattenville' -> Manhattanville University); the map only
--   matched exact words, so it stayed empty while the list showed results.
--   map_points now uses the same rule. Same signature, same results otherwise.
-- =============================================================================

create or replace function edu.map_points(
  p_country text default null, p_state text default null, p_type text default null,
  p_management text default null, p_q text default null, p_limit int default 20000,
  p_place text default null, p_has_website boolean default null,
  p_year_from int default null, p_year_to int default null,
  p_lat float8 default null, p_lng float8 default null, p_radius_km float8 default null
)
returns table (id uuid, name text, lat numeric, lng numeric, school_type_code text)
language sql
stable
security invoker
set search_path = ''
as $$
  with params as (
    select nullif(trim(p_q), '') as q,
           array_remove(regexp_split_to_array(lower(coalesce(trim(p_q), '')), '\s+'), '') as words
  ),
  base as (
    select v.id, v.name, v.latitude, v.longitude, v.school_type_code,
      (p.q is not null and not exists (
         select 1 from unnest(p.words) w where position(w in lower(v.name)) = 0
      )) as all_words,
      case when p.q is null then 0::real
           else greatest(extensions.word_similarity(lower(p.q), lower(v.name)), extensions.similarity(lower(p.q), lower(v.name)))
      end as score
    from edu.v_institutions v, params p
    where (p_country is null or v.country_iso2 = p_country)
      and (p_state is null or v.subdivision_code = p_state)
      and (p_type is null or v.school_type_code = p_type)
      and (p_management is null or v.management_type_code = p_management)
      and (p_place is null or v.city ilike '%' || p_place || '%' or v.district ilike '%' || p_place || '%')
      and (p_has_website is null or (v.website is not null) = p_has_website)
      and (p_year_from is null or v.year_established >= p_year_from)
      and (p_year_to is null or v.year_established <= p_year_to)
      and (p_radius_km is null or p_lat is null or p_lng is null
           or edu.distance_km(p_lat, p_lng, v.latitude::float8, v.longitude::float8) <= p_radius_km)
  ),
  -- Exact words first; similar names only when nothing matches exactly. Decided
  -- over the same records as the list (with or without a map location).
  has_exact as (
    select exists (select 1 from base where all_words) as yes
  )
  select b.id, b.name, b.latitude, b.longitude, b.school_type_code
  from base b, params p, has_exact h
  where b.latitude is not null and b.longitude is not null
    and (p.q is null or b.all_words or (not h.yes and b.score >= 0.45))
  limit least(greatest(p_limit, 1), 30000);
$$;
