-- =============================================================================
-- Migration 15: richer discovery filters, country breakdowns, data-quality views
-- -----------------------------------------------------------------------------
--   * search_institutions / map_points: optional filters for "has a website",
--     year established (from/to), distance from a point (radius) and the
--     visible map area. All new parameters are optional, so existing calls
--     keep working. The map now matches names the same way as the list.
--   * v_country_management: institutions per country and management type.
--   * v_source_mix: institutions per country and kind of source.
--   * v_duplicate_candidates / v_data_quality: for the admin review page.
--     Read-only views over public data; nothing is merged or changed.
-- =============================================================================

drop function if exists edu.search_institutions(text, text, text, text, text, text, text, float8, float8, int, int);
drop function if exists edu.map_points(text, text, text, text, text, int);

create function edu.search_institutions(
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
  p_offset     int default 0,
  p_has_website boolean default null,       -- true: only with a checked website
  p_year_from  int default null,            -- year established, inclusive
  p_year_to    int default null,
  p_radius_km  float8 default null,         -- with p_lat/p_lng: only within this distance
  p_south      float8 default null,         -- visible map area (all four, or none)
  p_west       float8 default null,
  p_north      float8 default null,
  p_east       float8 default null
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
      and (p_has_website is null or (v.website is not null) = p_has_website)
      and (p_year_from is null or v.year_established >= p_year_from)
      and (p_year_to is null or v.year_established <= p_year_to)
      and (p_south is null or p_west is null or p_north is null or p_east is null or (
            v.latitude between p_south and p_north
            and case when p_west <= p_east then v.longitude between p_west and p_east
                     else v.longitude >= p_west or v.longitude <= p_east end))
  ),
  -- Typo tolerance only as a fallback: if some names contain every word, show
  -- those; otherwise show names that resemble the query ('Manhatanville').
  has_exact as (
    select exists (select 1 from matched where all_words) as yes
  ),
  filtered as (
    select m.* from matched m, params p, has_exact h
    where (p.q is null or m.all_words or (not h.yes and m.score >= 0.45))
      and (p_radius_km is null or m.dist <= p_radius_km)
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

create function edu.map_points(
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
  -- Same filters as the list (every word of the name must appear).
  select v.id, v.name, v.latitude, v.longitude, v.school_type_code
  from edu.v_institutions v
  where v.latitude is not null and v.longitude is not null
    and (p_country is null or v.country_iso2 = p_country)
    and (p_state is null or v.subdivision_code = p_state)
    and (p_type is null or v.school_type_code = p_type)
    and (p_management is null or v.management_type_code = p_management)
    and (p_place is null or v.city ilike '%' || p_place || '%' or v.district ilike '%' || p_place || '%')
    and (p_has_website is null or (v.website is not null) = p_has_website)
    and (p_year_from is null or v.year_established >= p_year_from)
    and (p_year_to is null or v.year_established <= p_year_to)
    and (nullif(trim(p_q), '') is null or not exists (
          select 1 from unnest(array_remove(regexp_split_to_array(lower(trim(p_q)), '\s+'), '')) w
          where position(w in lower(v.name)) = 0))
    and (p_radius_km is null or p_lat is null or p_lng is null
         or edu.distance_km(p_lat, p_lng, v.latitude::float8, v.longitude::float8) <= p_radius_km)
  limit least(greatest(p_limit, 1), 30000);
$$;

grant execute on function edu.search_institutions(text, text, text, text, text, text, text, float8, float8, int, int, boolean, int, int, float8, float8, float8, float8, float8) to anon, authenticated;
grant execute on function edu.map_points(text, text, text, text, text, int, text, boolean, int, int, float8, float8, float8) to anon, authenticated;

-- Institutions per country and management type (active countries only).
create or replace view edu.v_country_management with (security_invoker = true) as
select s.country_iso2,
       coalesce(m.label, 'Not recorded') as management_label,
       s.management_type_code,
       count(*)::int as institutions
from edu.schools s
join core.countries c on c.iso2 = s.country_iso2 and c.is_active
left join edu.management_types m on m.code = s.management_type_code
where s.name ~ '[[:alpha:]].*[[:alpha:]].*[[:alpha:]]'
group by s.country_iso2, m.label, s.management_type_code;

-- Institutions per country and kind of source (official, international, community...).
create or replace view edu.v_source_mix with (security_invoker = true) as
select s.country_iso2,
       coalesce(src.source_type_code, 'none') as source_type_code,
       count(*)::int as institutions,
       count(*) filter (where s.verification_status = 'verified')::int as reviewed,
       max(s.updated_at) as last_updated
from edu.schools s
join core.countries c on c.iso2 = s.country_iso2 and c.is_active
left join core.sources src on src.id = s.source_id
where s.name ~ '[[:alpha:]].*[[:alpha:]].*[[:alpha:]]'
group by s.country_iso2, coalesce(src.source_type_code, 'none');

-- Possible duplicates: same simplified name in the same country and state, or
-- the same website host in the same country. Candidates only: a person decides.
create or replace view edu.v_duplicate_candidates with (security_invoker = true) as
with keyed as (
  select s.id, s.name, s.country_iso2, s.subdivision_code,
         trim(regexp_replace(lower(s.name), '[^[:alnum:]]+', ' ', 'g')) as name_key,
         nullif(lower(regexp_replace(regexp_replace(s.website, '^https?://(www[0-9]?\.)?', ''), '[/:?#].*$', '')), '') as host
  from edu.schools s
)
select 'same name' as reason, country_iso2, subdivision_code, name_key as match_key,
       count(*)::int as records, array_agg(id order by id) as ids, array_agg(name order by id) as names
from keyed
group by country_iso2, subdivision_code, name_key
having count(*) > 1
union all
select 'same website', country_iso2, null, host,
       count(*)::int, array_agg(id order by id), array_agg(name order by id)
from keyed
where host is not null
group by country_iso2, host
having count(*) between 2 and 5;   -- larger groups are usually a university and its colleges

-- Data quality per country, for the admin page.
create or replace view edu.v_data_quality with (security_invoker = true) as
select s.country_iso2,
       count(*)::int as institutions,
       count(*) filter (where s.latitude is null or s.longitude is null)::int as missing_location,
       count(*) filter (where s.website is null)::int as missing_website,
       count(*) filter (where s.website_status = 'broken')::int as broken_website,
       count(*) filter (where s.website_status = 'mismatch')::int as wrong_website,
       count(*) filter (where s.website is not null and s.website_checked_at is null)::int as website_unchecked,
       count(*) filter (where s.phone is null and s.email is null)::int as missing_contact,
       count(*) filter (where s.subdivision_code is null)::int as missing_state,
       count(*) filter (where s.updated_at < now() - interval '1 year')::int as stale,
       max(s.updated_at) as last_updated
from edu.schools s
group by s.country_iso2;
