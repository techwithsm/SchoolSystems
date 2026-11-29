-- =============================================================================
-- Migration 14: alphabetical order starts with real names
-- -----------------------------------------------------------------------------
--   Browsing A-Z used to open with names that begin with digits or symbols
--   ('17 Instituto…', '1972 Año…'). Those now come after the alphabetical list.
--   Same function signature and results; only the tie-break order changes.
-- =============================================================================

create or replace function edu.search_institutions(
  p_q          text default null,
  p_country    text default null,
  p_state      text default null,
  p_place      text default null,
  p_type       text default null,
  p_management text default null,
  p_sort       text default 'relevance',   -- relevance | name | newest | oldest | nearest
  p_lat        float8 default null,
  p_lng        float8 default null,
  p_limit      int default 20,
  p_offset     int default 0
)
returns table (
  id uuid, name text, local_name text, school_type_code text, school_type_label text, local_type text,
  management_type_code text, management_label text, country_iso2 text, country_name text,
  subdivision_code text, subdivision_name text, district text, city text, address_line text, postal_code text,
  latitude numeric, longitude numeric, phone text, email text, website text, year_established smallint,
  locality_type_code text, affiliated_to_id uuid, affiliated_to_name text, verification_status text,
  distance_km float8, score real, total_count bigint
)
language sql
stable
security invoker
set search_path = ''
as $$
  with params as (
    select nullif(trim(p_q), '') as q,
           array_remove(regexp_split_to_array(lower(coalesce(trim(p_q), '')), '\s+'), '') as words
  ),
  matched as (
    select v.*,
      case when p.q is null then 0::real
           else greatest(extensions.word_similarity(lower(p.q), lower(v.name)), extensions.similarity(lower(p.q), lower(v.name)))
      end as score,
      (p.q is not null and not exists (
         select 1 from unnest(p.words) w where position(w in lower(v.name)) = 0
      )) as all_words,
      case when p_lat is not null and p_lng is not null and v.latitude is not null and v.longitude is not null
           then edu.distance_km(p_lat, p_lng, v.latitude::float8, v.longitude::float8) end as dist
    from edu.v_institutions v, params p
    where (p_country is null or v.country_iso2 = p_country)
      and (p_state is null or v.subdivision_code = p_state)
      and (p_type is null or v.school_type_code = p_type)
      and (p_management is null or v.management_type_code = p_management)
      and (p_place is null or v.city ilike '%' || p_place || '%' or v.district ilike '%' || p_place || '%')
  ),
  -- Typo tolerance only as a fallback: if some names contain every word, show
  -- those; otherwise show names that resemble the query ('Manhatanville').
  has_exact as (
    select exists (select 1 from matched where all_words) as yes
  ),
  filtered as (
    select m.* from matched m, params p, has_exact h
    where p.q is null or m.all_words or (not h.yes and m.score >= 0.45)
  )
  select f.id, f.name, f.local_name, f.school_type_code, f.school_type_label, f.local_type,
         f.management_type_code, f.management_label, f.country_iso2::text, f.country_name,
         f.subdivision_code, f.subdivision_name, f.district, f.city, f.address_line, f.postal_code,
         f.latitude, f.longitude, f.phone, f.email, f.website, f.year_established,
         f.locality_type_code, f.affiliated_to_id, f.affiliated_to_name, f.verification_status::text,
         f.dist, f.score, count(*) over () as total_count
  from filtered f
  order by
    case when p_sort = 'nearest' then f.dist end asc nulls last,
    case when p_sort = 'newest' then f.year_established end desc nulls last,
    case when p_sort = 'oldest' then f.year_established end asc nulls last,
    case when p_sort = 'relevance' then f.all_words end desc,
    case when p_sort = 'relevance' then f.score end desc,
    -- Names that start with a letter first: '17 Instituto…' and '2Premier…' go last.
    (f.name !~ '^[[:alpha:]]') asc,
    f.name asc, f.id asc
  limit least(greatest(p_limit, 1), 100)
  offset greatest(p_offset, 0);
$$;
