-- =============================================================================
-- Migration 12: Search, suggestions, map, nearby, corrections
-- -----------------------------------------------------------------------------
-- All read functions run as the caller (security invoker) on the public view
-- edu.v_institutions, so they only see published (active-country) records.
-- =============================================================================

-- Great-circle distance in km.
create or replace function edu.distance_km(lat1 float8, lng1 float8, lat2 float8, lng2 float8)
returns float8
language sql
immutable
parallel safe
set search_path = ''
as $$
  select 6371 * 2 * asin(sqrt(
    power(sin(radians(lat2 - lat1) / 2), 2) +
    cos(radians(lat1)) * cos(radians(lat2)) * power(sin(radians(lng2 - lng1) / 2), 2)
  ));
$$;

-- ---------------------------------------------------------------------------
-- Search: every word must be in the name OR the whole query must be close to
-- the name (typos: 'Manhatanville'), filters, sorting, paging, total count.
-- ---------------------------------------------------------------------------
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
    f.name asc, f.id asc
  limit least(greatest(p_limit, 1), 100)
  offset greatest(p_offset, 0);
$$;

-- ---------------------------------------------------------------------------
-- Suggestions while typing: institutions whose name starts with / contains /
-- resembles the text. Short and fast.
-- ---------------------------------------------------------------------------
create or replace function edu.suggest_institutions(p_q text, p_limit int default 8)
returns table (id uuid, name text, city text, subdivision_name text, country_name text, school_type_code text)
language sql
stable
security invoker
set search_path = ''
as $$
  select v.id, v.name, v.city, v.subdivision_name, v.country_name, v.school_type_code
  from edu.v_institutions v
  where length(trim(p_q)) >= 2
    and (v.name ilike '%' || trim(p_q) || '%'
         or extensions.word_similarity(lower(trim(p_q)), lower(v.name)) >= 0.5)
  order by
    (lower(v.name) like lower(trim(p_q)) || '%') desc,
    (v.name ilike '%' || trim(p_q) || '%') desc,
    extensions.word_similarity(lower(trim(p_q)), lower(v.name)) desc,
    length(v.name) asc
  limit least(greatest(p_limit, 1), 15);
$$;

-- ---------------------------------------------------------------------------
-- Nearby institutions (same country, by distance).
-- ---------------------------------------------------------------------------
create or replace function edu.nearby_institutions(p_id uuid, p_limit int default 6)
returns table (id uuid, name text, city text, school_type_code text, school_type_label text, distance_km float8)
language sql
stable
security invoker
set search_path = ''
as $$
  with me as (
    select latitude::float8 as lat, longitude::float8 as lng, country_iso2
    from edu.v_institutions where id = p_id and latitude is not null and longitude is not null
  )
  select v.id, v.name, v.city, v.school_type_code, v.school_type_label,
         edu.distance_km(me.lat, me.lng, v.latitude::float8, v.longitude::float8) as distance_km
  from edu.v_institutions v, me
  where v.id <> p_id and v.country_iso2 = me.country_iso2
    and v.latitude is not null and v.longitude is not null
    -- cheap bounding box (~2 degrees) before the exact distance
    and v.latitude between me.lat - 2 and me.lat + 2
    and v.longitude between me.lng - 2 and me.lng + 2
  order by distance_km
  limit least(greatest(p_limit, 1), 20);
$$;

-- ---------------------------------------------------------------------------
-- Map points for the current filters (only rows with coordinates).
-- ---------------------------------------------------------------------------
create or replace function edu.map_points(
  p_country text default null, p_state text default null, p_type text default null,
  p_management text default null, p_q text default null, p_limit int default 20000
)
returns table (id uuid, name text, lat numeric, lng numeric, school_type_code text)
language sql
stable
security invoker
set search_path = ''
as $$
  select v.id, v.name, v.latitude, v.longitude, v.school_type_code
  from edu.v_institutions v
  where v.latitude is not null and v.longitude is not null
    and (p_country is null or v.country_iso2 = p_country)
    and (p_state is null or v.subdivision_code = p_state)
    and (p_type is null or v.school_type_code = p_type)
    and (p_management is null or v.management_type_code = p_management)
    and (nullif(trim(p_q), '') is null or v.name ilike '%' || trim(p_q) || '%')
  limit least(greatest(p_limit, 1), 30000);
$$;

grant execute on function edu.distance_km(float8, float8, float8, float8) to anon, authenticated;
grant execute on function edu.search_institutions(text, text, text, text, text, text, text, float8, float8, int, int) to anon, authenticated;
grant execute on function edu.suggest_institutions(text, int) to anon, authenticated;
grant execute on function edu.nearby_institutions(uuid, int) to anon, authenticated;
grant execute on function edu.map_points(text, text, text, text, text, int) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Corrections suggested by visitors. Written by the server (service role)
-- after validation; readable only by admins.
-- ---------------------------------------------------------------------------
create table edu.corrections (
  id              uuid primary key default gen_random_uuid(),
  institution_id  uuid not null references edu.schools (id) on delete cascade,
  field           text not null check (field in ('name', 'address', 'phone', 'email', 'website', 'type', 'other')),
  suggestion      text not null check (length(suggestion) between 3 and 2000),
  contact_email   text check (contact_email is null or contact_email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  status          text not null default 'new' check (status in ('new', 'applied', 'rejected')),
  created_at      timestamptz not null default now(),
  resolved_at     timestamptz
);
create index corrections_status_idx on edu.corrections (status, created_at desc);

alter table edu.corrections enable row level security;
revoke all on edu.corrections from anon;
create policy "Admins can read corrections" on edu.corrections
  for select to authenticated
  using (exists (select 1 from core.admin_users a where a.user_id = (select auth.uid())));
