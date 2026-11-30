import 'server-only';
import { cache } from 'react';
import { cacheLife, cacheTag } from 'next/cache';
import { createPublicClient } from '@/lib/supabase/public';
import { sourceKind } from '@/lib/provenance';
import { RADII } from '@/lib/radii';

export { RADII };
import { titleCase } from '@/lib/text';

/** Cache tag for directory filter data; cleared after an admin sync. */
export const DIRECTORY_CACHE_TAG = 'directory';

/** Every label shown to visitors is Title Case, whatever the source wrote. */
function withTitleCaseLabels<T extends { school_type_label?: string | null; management_label?: string | null; local_type?: string | null }>(row: T): T {
  return {
    ...row,
    ...('school_type_label' in row ? { school_type_label: titleCase(row.school_type_label) } : {}),
    ...('management_label' in row ? { management_label: titleCase(row.management_label) } : {}),
    ...('local_type' in row ? { local_type: titleCase(row.local_type) } : {}),
  };
}

/** PostgREST "function not found": the database migration is not applied yet. */
const missingFunction = (e: { code?: string } | null) => e?.code === 'PGRST202' || e?.code === '42883';

// -----------------------------------------------------------------------------
// Filters (from the URL, so searches are shareable and work without JavaScript)
// -----------------------------------------------------------------------------

export const PAGE_SIZE = 20;
const MAX_PAGE = 500;
export const SORTS = ['relevance', 'name', 'newest', 'oldest', 'nearest'] as const;
export type Sort = (typeof SORTS)[number];

export interface Filters {
  q: string; // name: every word, or close to it (typos)
  country: string; // ISO 3166-1 alpha-2
  state: string; // ISO 3166-2
  place: string; // city or district contains
  type: string; // edu.school_types code
  management: string; // edu.management_types code
  sort: Sort;
  near: { lat: number; lng: number } | null; // visitor's location (from "Near me")
  view: 'list' | 'map';
  page: number;
  sel: string; // id of the institution shown in the detail panel ('' = none)
  web: boolean; // only institutions with a checked website
  yearFrom: number | null; // year established, inclusive
  yearTo: number | null;
  radius: number | null; // km around `near`
  area: { s: number; w: number; n: number; e: number } | null; // visible map area ("Search this area")
}


type RawParams = Record<string, string | string[] | undefined>;

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? '';

/** Free text: trimmed, max 100 chars, without characters that have meaning in filters. */
function cleanText(v: string): string {
  return v
    .replace(/[%_*,()"\\:]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 100);
}

function parseNear(v: string): Filters['near'] {
  const m = v.match(/^(-?\d{1,2}(?:\.\d+)?),(-?\d{1,3}(?:\.\d+)?)$/);
  if (!m) return null;
  const lat = Number(m[1]);
  const lng = Number(m[2]);
  return Math.abs(lat) <= 90 && Math.abs(lng) <= 180 ? { lat: Math.round(lat * 1e4) / 1e4, lng: Math.round(lng * 1e4) / 1e4 } : null;
}

function parseYear(v: string): number | null {
  const n = Number.parseInt(v, 10);
  return Number.isFinite(n) && n >= 1000 && n <= 2100 ? n : null;
}

function parseArea(v: string): Filters['area'] {
  const parts = v.split(',').map(Number);
  if (parts.length !== 4 || parts.some((x) => !Number.isFinite(x))) return null;
  const [s, w, n, e] = parts.map((x) => Math.round(x * 1e4) / 1e4);
  return Math.abs(s) <= 90 && Math.abs(n) <= 90 && s < n && Math.abs(w) <= 180 && Math.abs(e) <= 180 ? { s, w, n, e } : null;
}

/** Untrusted URL params -> safe, validated filters. Invalid values are dropped. */
export function parseFilters(params: RawParams): Filters {
  const country = first(params.country).toUpperCase();
  const state = first(params.state).toUpperCase();
  const type = first(params.type);
  const management = first(params.management);
  const page = Number.parseInt(first(params.page), 10);
  const near = parseNear(first(params.near));
  const q = cleanText(first(params.q));
  const sortParam = first(params.sort) as Sort;
  const sort: Sort = SORTS.includes(sortParam)
    ? sortParam === 'nearest' && !near
      ? q ? 'relevance' : 'name'
      : sortParam
    : near
      ? 'nearest'
      : q
        ? 'relevance'
        : 'name';

  return {
    q,
    country: /^[A-Z]{2}$/.test(country) ? country : '',
    state: /^[A-Z]{2}-[A-Z0-9]{1,3}$/.test(state) && (!country || state.startsWith(`${country}-`)) ? state : '',
    place: cleanText(first(params.place)),
    type: /^[a-z_]{1,40}$/.test(type) ? type : '',
    management: /^[a-z_]{1,40}$/.test(management) ? management : '',
    sort,
    near,
    view: first(params.view) === 'map' ? 'map' : 'list',
    page: Number.isFinite(page) && page >= 1 ? Math.min(page, MAX_PAGE) : 1,
    sel: isUuid(first(params.sel)) ? first(params.sel).toLowerCase() : '',
    web: first(params.web) === '1',
    ...(() => {
      let yearFrom = parseYear(first(params.from));
      let yearTo = parseYear(first(params.to));
      if (yearFrom && yearTo && yearFrom > yearTo) [yearFrom, yearTo] = [yearTo, yearFrom];
      return { yearFrom, yearTo };
    })(),
    radius: near && (RADII as readonly number[]).includes(Number(first(params.km))) ? Number(first(params.km)) : null,
    area: parseArea(first(params.area)),
  };
}

export function hasAnyFilter(f: Filters): boolean {
  return !!(f.q || f.country || f.state || f.place || f.type || f.management || f.near || f.web || f.yearFrom || f.yearTo || f.area);
}

/** URL of the search page for these filters, with overrides. Empty values are omitted. */
export function filtersToHref(f: Filters, overrides: Partial<Filters> = {}): string {
  const merged = { ...f, ...overrides };
  const sp = new URLSearchParams();
  for (const key of ['q', 'country', 'state', 'place', 'type', 'management'] as const) {
    if (merged[key]) sp.set(key, merged[key]);
  }
  if (merged.near) sp.set('near', `${merged.near.lat},${merged.near.lng}`);
  if (merged.near && merged.radius) sp.set('km', String(merged.radius));
  if (merged.web) sp.set('web', '1');
  if (merged.yearFrom) sp.set('from', String(merged.yearFrom));
  if (merged.yearTo) sp.set('to', String(merged.yearTo));
  if (merged.area) sp.set('area', `${merged.area.s},${merged.area.w},${merged.area.n},${merged.area.e}`);
  const defaultSort = merged.near ? 'nearest' : merged.q ? 'relevance' : 'name';
  if (merged.sort !== defaultSort) sp.set('sort', merged.sort);
  if (merged.view === 'map') sp.set('view', 'map');
  if (merged.page > 1) sp.set('page', String(merged.page));
  if (merged.sel) sp.set('sel', merged.sel);
  const qs = sp.toString();
  return qs ? `/search?${qs}` : '/search';
}

// -----------------------------------------------------------------------------
// Filter options and site statistics (cached: change only when data is synced)
// -----------------------------------------------------------------------------

export interface FacetRow {
  country_iso2: string;
  country_name: string;
  subdivision_code: string | null;
  subdivision_name: string | null;
  school_type_code: string;
  school_type_label: string;
  school_type_sort: number;
  institutions: number;
}

export interface Option {
  value: string;
  label: string;
  count?: number;
}

export async function getFacets(): Promise<FacetRow[]> {
  'use cache';
  cacheLife('hours');
  cacheTag(DIRECTORY_CACHE_TAG);
  const db = createPublicClient();
  const rows: FacetRow[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await db
      .schema('edu')
      .from('v_institution_facets')
      .select('*')
      .range(from, from + 999);
    if (error) throw new Error(`Could not load filters: ${error.message}`);
    rows.push(...((data ?? []) as FacetRow[]).map((r) => ({ ...r, school_type_label: titleCase(r.school_type_label) ?? r.school_type_label })));
    if (!data || data.length < 1000) break;
  }
  return rows;
}

export async function getManagementOptions(): Promise<Option[]> {
  'use cache';
  cacheLife('days');
  const { data, error } = await createPublicClient()
    .schema('edu')
    .from('management_types')
    .select('code, label')
    .order('sort_order');
  if (error) throw new Error(`Could not load management types: ${error.message}`);
  return (data ?? []).map((m) => ({ value: m.code, label: titleCase(m.label) ?? m.label }));
}

function sumBy(rows: FacetRow[], key: (r: FacetRow) => string | null, label: (r: FacetRow) => string): Option[] {
  const map = new Map<string, Option>();
  for (const r of rows) {
    const k = key(r);
    if (!k) continue;
    const o = map.get(k) ?? { value: k, label: label(r), count: 0 };
    o.count! += r.institutions;
    map.set(k, o);
  }
  return [...map.values()];
}

/** Options for each dropdown, narrowed by the other selections. */
export function buildOptions(facets: FacetRow[], f: Pick<Filters, 'country' | 'state'>) {
  const inCountry = f.country ? facets.filter((r) => r.country_iso2 === f.country) : facets;
  const inState = f.state ? inCountry.filter((r) => r.subdivision_code === f.state) : inCountry;

  const countries = sumBy(facets, (r) => r.country_iso2, (r) => r.country_name).sort((a, b) => a.label.localeCompare(b.label));
  const states = f.country
    ? sumBy(inCountry, (r) => r.subdivision_code, (r) => r.subdivision_name ?? r.subdivision_code ?? '').sort((a, b) =>
        a.label.localeCompare(b.label),
      )
    : [];
  const typeSort = new Map(facets.map((r) => [r.school_type_code, r.school_type_sort]));
  const types = sumBy(inState, (r) => r.school_type_code, (r) => r.school_type_label).sort(
    (a, b) => (typeSort.get(a.value) ?? 0) - (typeSort.get(b.value) ?? 0),
  );
  const total = facets.reduce((n, r) => n + r.institutions, 0);
  return { countries, states, types, total };
}

export interface SiteStats {
  institutions: number;
  universities: number;
  colleges: number;
  countries: { iso2: string; name: string; institutions: number; states: number; universities: number }[];
  states: number;
}

/** Headline numbers for the home page and country cards. */
export async function getSiteStats(): Promise<SiteStats> {
  const facets = await getFacets();
  const byCountry = new Map<string, SiteStats['countries'][number] & { stateSet: Set<string> }>();
  for (const r of facets) {
    const c = byCountry.get(r.country_iso2) ?? {
      iso2: r.country_iso2,
      name: r.country_name,
      institutions: 0,
      states: 0,
      universities: 0,
      stateSet: new Set<string>(),
    };
    c.institutions += r.institutions;
    if (r.school_type_code === 'higher_ed_university') c.universities += r.institutions;
    if (r.subdivision_code) c.stateSet.add(r.subdivision_code);
    byCountry.set(r.country_iso2, c);
  }
  const countries = [...byCountry.values()]
    .map(({ stateSet, ...c }) => ({ ...c, states: stateSet.size }))
    .sort((a, b) => b.institutions - a.institutions);
  const sum = (t: string) => facets.filter((r) => r.school_type_code === t).reduce((n, r) => n + r.institutions, 0);
  return {
    institutions: facets.reduce((n, r) => n + r.institutions, 0),
    universities: sum('higher_ed_university'),
    colleges: sum('higher_ed_college'),
    countries,
    states: countries.reduce((n, c) => n + c.states, 0),
  };
}

// -----------------------------------------------------------------------------
// Search results
// -----------------------------------------------------------------------------

export interface InstitutionRow {
  id: string;
  name: string;
  local_name: string | null;
  school_type_code: string;
  school_type_label: string;
  local_type: string | null;
  management_type_code?: string | null;
  management_label: string | null;
  country_iso2: string;
  country_name: string;
  subdivision_name: string | null;
  district: string | null;
  city: string | null;
  address_line: string | null;
  postal_code: string | null;
  latitude?: number | null;
  longitude?: number | null;
  phone: string | null;
  email: string | null;
  website: string | null;
  year_established: number | null;
  locality_type_code: string | null;
  affiliated_to_id: string | null;
  affiliated_to_name: string | null;
  distance_km?: number | null;
}

const LIST_COLUMNS =
  'id, name, local_name, school_type_code, school_type_label, local_type, management_type_code, management_label, country_iso2, country_name, subdivision_name, district, city, address_line, postal_code, latitude, longitude, phone, email, website, year_established, locality_type_code, affiliated_to_id, affiliated_to_name';

/** Simple search on the view: used until migration 12 (search functions) is applied. */
async function searchFallback(f: Filters): Promise<{ rows: InstitutionRow[]; total: number }> {
  let query = createPublicClient().schema('edu').from('v_institutions').select(LIST_COLUMNS, { count: 'exact' });
  for (const word of f.q.split(' ').filter(Boolean)) query = query.ilike('name', `%${word}%`);
  if (f.country) query = query.eq('country_iso2', f.country);
  if (f.state) query = query.eq('subdivision_code', f.state);
  if (f.type) query = query.eq('school_type_code', f.type);
  if (f.management) query = query.eq('management_type_code', f.management);
  if (f.place) query = query.or(`city.ilike.*${f.place}*,district.ilike.*${f.place}*`);
  if (f.sort === 'newest') query = query.order('year_established', { ascending: false, nullsFirst: false });
  if (f.sort === 'oldest') query = query.order('year_established', { ascending: true, nullsFirst: false });

  const from = (f.page - 1) * PAGE_SIZE;
  const { data, error, count } = await query.order('name').order('id').range(from, from + PAGE_SIZE - 1);
  if (error && error.code !== 'PGRST103') throw new Error(`Search failed: ${error.message}`);
  return { rows: ((data ?? []) as unknown as InstitutionRow[]).map(withTitleCaseLabels), total: count ?? 0 };
}

/** Optional filters added in migration 15 (only sent when used, so older databases keep working). */
function advancedParams(f: Filters) {
  return {
    ...(f.web ? { p_has_website: true } : {}),
    ...(f.yearFrom ? { p_year_from: f.yearFrom } : {}),
    ...(f.yearTo ? { p_year_to: f.yearTo } : {}),
    ...(f.near && f.radius ? { p_radius_km: f.radius } : {}),
  };
}

export async function searchInstitutions(f: Filters): Promise<{ rows: InstitutionRow[]; total: number }> {
  const { data, error } = await createPublicClient()
    .schema('edu')
    .rpc('search_institutions', {
      p_q: f.q || null,
      p_country: f.country || null,
      p_state: f.state || null,
      p_place: f.place || null,
      p_type: f.type || null,
      p_management: f.management || null,
      p_sort: f.sort,
      p_lat: f.near?.lat ?? null,
      p_lng: f.near?.lng ?? null,
      p_limit: PAGE_SIZE,
      p_offset: (f.page - 1) * PAGE_SIZE,
      ...advancedParams(f),
      ...(f.area ? { p_south: f.area.s, p_west: f.area.w, p_north: f.area.n, p_east: f.area.e } : {}),
    });
  if (missingFunction(error)) return searchFallback(f);
  if (error) throw new Error(`Search failed: ${error.message}`);
  const rows = (data ?? []) as (InstitutionRow & { total_count: number })[];
  let total = rows[0]?.total_count ?? 0;
  if (rows.length === 0 && f.page > 1) {
    // Past the last page: still report the real total.
    const firstPage = await searchInstitutions({ ...f, page: 1 });
    total = firstPage.total;
  }
  const clean = rows.map((r) => {
    const row: Partial<typeof r> = { ...r };
    delete row.total_count;
    return withTitleCaseLabels(row as InstitutionRow);
  });
  return { rows: clean, total: Number(total) };
}

export interface Suggestion {
  id: string;
  name: string;
  city: string | null;
  subdivision_name: string | null;
  country_name: string;
  school_type_code: string;
}

export async function suggestInstitutions(q: string): Promise<Suggestion[]> {
  const text = cleanText(q);
  if (text.length < 2) return [];
  const db = createPublicClient();
  const { data, error } = await db.schema('edu').rpc('suggest_institutions', { p_q: text, p_limit: 8 });
  if (missingFunction(error)) {
    const r = await db
      .schema('edu')
      .from('v_institutions')
      .select('id, name, city, subdivision_name, country_name, school_type_code')
      .ilike('name', `%${text}%`)
      .order('name')
      .limit(8);
    return (r.data ?? []) as Suggestion[];
  }
  if (error) throw new Error(`Suggestions failed: ${error.message}`);
  return (data ?? []) as Suggestion[];
}

export interface MapPoint {
  id: string;
  name: string;
  lat: number;
  lng: number;
  school_type_code: string;
}

export async function getMapPoints(f: Filters): Promise<{ points: MapPoint[]; capped: boolean }> {
  const LIMIT = 20000;
  const db = createPublicClient();
  const { data, error } = await db.schema('edu').rpc('map_points', {
    p_country: f.country || null,
    p_state: f.state || null,
    p_type: f.type || null,
    p_management: f.management || null,
    p_q: f.q || null,
    p_limit: LIMIT,
    ...(f.place ? { p_place: f.place } : {}),
    ...advancedParams(f),
    ...(f.near && f.radius ? { p_lat: f.near.lat, p_lng: f.near.lng } : {}),
  });
  if (missingFunction(error)) {
    // Before migration 12: read the view directly, page by page.
    const points: MapPoint[] = [];
    for (let from = 0; from < LIMIT; from += 1000) {
      let q = db
        .schema('edu')
        .from('v_institutions')
        .select('id, name, latitude, longitude, school_type_code')
        .not('latitude', 'is', null)
        .not('longitude', 'is', null);
      if (f.country) q = q.eq('country_iso2', f.country);
      if (f.state) q = q.eq('subdivision_code', f.state);
      if (f.type) q = q.eq('school_type_code', f.type);
      if (f.management) q = q.eq('management_type_code', f.management);
      if (f.q) q = q.ilike('name', `%${f.q}%`);
      const page = await q.order('id').range(from, from + 999);
      if (page.error) throw new Error(`Map failed: ${page.error.message}`);
      for (const r of page.data ?? []) {
        points.push({ id: r.id, name: r.name, lat: Number(r.latitude), lng: Number(r.longitude), school_type_code: r.school_type_code });
      }
      if (!page.data || page.data.length < 1000) break;
    }
    return { points, capped: points.length >= LIMIT };
  }
  if (error) throw new Error(`Map failed: ${error.message}`);
  const points = ((data ?? []) as { id: string; name: string; lat: number | string; lng: number | string; school_type_code: string }[]).map(
    (p) => ({ ...p, lat: Number(p.lat), lng: Number(p.lng) }),
  );
  return { points, capped: points.length >= LIMIT };
}

// -----------------------------------------------------------------------------
// Detail page
// -----------------------------------------------------------------------------

export const isUuid = (s: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);

export interface RelatedInstitution {
  id: string;
  name: string;
  city: string | null;
  school_type_code: string;
  school_type_label: string;
  distance_km?: number | null;
}

export interface InstitutionDetail extends InstitutionRow {
  latitude: number | null;
  longitude: number | null;
  subdivision_code: string | null;
  enrollment: number | null;
  enrollment_year: number | null;
  external_id: string | null;
  external_id_scheme: string | null;
  status_code: string | null;
  verification_status: string;
  last_verified: string | null;
  source: { title: string; url: string | null; publisher: string | null; accessed_on: string; source_type_code: string | null } | null;
  affiliatedColleges: { id: string; name: string; district: string | null }[];
  affiliatedCount: number;
  checks: {
    website_checked_at: string | null;
    website_found_by: string | null;
    phone_source: string | null;
    email_source: string | null;
    address_source?: string | null;
    created_at?: string | null;
    updated_at?: string | null;
    website_status?: string | null;
  } | null;
}

/** Cached per request: the panel and the mobile inline view share one fetch. */
export const getInstitution = cache(async (id: string): Promise<InstitutionDetail | null> => {
  if (!isUuid(id)) return null;
  const db = createPublicClient();

  const { data, error } = await db
    .schema('edu')
    .from('v_institutions')
    .select(
      `${LIST_COLUMNS}, subdivision_code, enrollment, enrollment_year, external_id, external_id_scheme, status_code, verification_status, last_verified, source_id`,
    )
    .eq('id', id)
    .maybeSingle();
  if (error) throw new Error(`Could not load institution: ${error.message}`);
  if (!data) return null;
  const row = data as unknown as InstitutionRow & Record<string, unknown>;

  const [sourceRes, collegesRes, checksRes] = await Promise.all([
    row.source_id
      ? db.schema('core').from('sources').select('title, url, publisher, accessed_on, source_type_code').eq('id', row.source_id as string).maybeSingle()
      : Promise.resolve({ data: null }),
    db
      .schema('edu')
      .from('v_institutions')
      .select('id, name, district', { count: 'exact' })
      .eq('affiliated_to_id', id)
      .order('name')
      .limit(50),
    // Freshness of the website/contact data (columns readable through public RLS).
    db
      .schema('edu')
      .from('schools')
      .select('website_checked_at, website_found_by, phone_source, email_source, address_source, created_at, updated_at, website_status')
      .eq('id', id)
      .maybeSingle()
      .then((r) =>
        // Before migration 13 there is no address_source column.
        r.error
          ? db.schema('edu').from('schools').select('website_checked_at, website_found_by, phone_source, email_source, created_at, updated_at').eq('id', id).maybeSingle()
          : r,
      ),
  ]);

  return {
    ...withTitleCaseLabels(row as unknown as InstitutionDetail),
    latitude: row.latitude == null ? null : Number(row.latitude),
    longitude: row.longitude == null ? null : Number(row.longitude),
    source: (sourceRes.data as InstitutionDetail['source']) ?? null,
    affiliatedColleges: (collegesRes.data ?? []) as InstitutionDetail['affiliatedColleges'],
    affiliatedCount: collegesRes.count ?? 0,
    checks: checksRes.error ? null : ((checksRes.data as InstitutionDetail['checks']) ?? null),
  };
});

/** Closest institutions in the same country (needs coordinates). */
export async function getNearby(id: string): Promise<RelatedInstitution[]> {
  const { data, error } = await createPublicClient().schema('edu').rpc('nearby_institutions', { p_id: id, p_limit: 6 });
  if (error) return []; // migration not applied, or no coordinates
  return ((data ?? []) as RelatedInstitution[]).map(withTitleCaseLabels);
}

/** Same type in the same state (or country), excluding itself. */
export async function getSimilar(d: InstitutionDetail): Promise<RelatedInstitution[]> {
  let q = createPublicClient()
    .schema('edu')
    .from('v_institutions')
    .select('id, name, city, school_type_code, school_type_label')
    .eq('country_iso2', d.country_iso2)
    .eq('school_type_code', d.school_type_code)
    .neq('id', d.id);
  if (d.subdivision_code) q = q.eq('subdivision_code', d.subdivision_code);
  if (d.local_type) q = q.eq('local_type', d.local_type);
  const { data } = await q.order('name').limit(6);
  return ((data ?? []) as RelatedInstitution[]).map(withTitleCaseLabels);
}

/** Several institutions by id (compare and shortlist pages). Max 12. */
export async function getInstitutionsByIds(ids: string[]): Promise<InstitutionRow[]> {
  const valid = [...new Set(ids.filter(isUuid))].slice(0, 12);
  if (!valid.length) return [];
  const { data, error } = await createPublicClient().schema('edu').from('v_institutions').select(LIST_COLUMNS).in('id', valid);
  if (error) throw new Error(`Could not load institutions: ${error.message}`);
  const byId = new Map(((data ?? []) as unknown as InstitutionRow[]).map((r) => [r.id, withTitleCaseLabels(r)]));
  return valid.map((id) => byId.get(id)).filter((r): r is InstitutionRow => !!r);
}

// -----------------------------------------------------------------------------
// Countries: education systems
// -----------------------------------------------------------------------------

export interface CountryOverview {
  iso2: string;
  name: string;
  continent_name: string;
  region_name: string | null;
  compulsory_start_age: number | null;
  compulsory_end_age: number | null;
  compulsory_years: number | null;
  academic_year_start_month: number | null;
  academic_year_end_month: number | null;
  private_enrollment_pct: number | null;
  private_enrollment_year: number | null;
  public_spending_pct_gdp: number | null;
  public_spending_year: number | null;
  verification_status: string | null;
}

export async function getCountryOverviews(): Promise<CountryOverview[]> {
  'use cache';
  cacheLife('hours');
  cacheTag(DIRECTORY_CACHE_TAG);
  const { data, error } = await createPublicClient().schema('edu').from('v_country_overview').select('*').order('name');
  if (error) throw new Error(`Could not load countries: ${error.message}`);
  return (data ?? []) as CountryOverview[];
}

export interface EducationStage {
  name: string;
  local_name: string | null;
  stage_type_code: string;
  isced_from: string;
  isced_to: string;
  start_age: number | null;
  end_age: number | null;
  duration_years: number | null;
  is_compulsory: boolean | null;
  is_free_public: boolean | null;
  grades_label: string | null;
  notes: string | null;
  sort_order: number;
}

export interface CountryDetail {
  overview: CountryOverview;
  profileText: string | null;
  compulsoryNotes: string | null;
  stages: EducationStage[];
  schoolTypes: { label: string; local_name: string | null; description: string | null; number_of_schools: number | null }[];
  literacy: { pct: number; year: number | null } | null;
}

export async function getCountryDetail(iso2: string): Promise<CountryDetail | null> {
  if (!/^[A-Z]{2}$/.test(iso2)) return null;
  const overview = (await getCountryOverviews()).find((c) => c.iso2 === iso2);
  if (!overview) return null;
  const db = createPublicClient();
  const [profile, stages, types] = await Promise.all([
    db
      .schema('edu')
      .from('country_profiles')
      .select('overview, compulsory_notes, literacy_rate_pct, literacy_rate_year')
      .eq('country_iso2', iso2)
      .maybeSingle(),
    db
      .schema('edu')
      .from('education_stages')
      .select('name, local_name, stage_type_code, isced_from, isced_to, start_age, end_age, duration_years, is_compulsory, is_free_public, grades_label, notes, sort_order')
      .eq('country_iso2', iso2)
      .order('sort_order'),
    db
      .schema('edu')
      .from('country_school_types')
      .select('local_name, description, number_of_schools, school_types(label)')
      .eq('country_iso2', iso2)
      .order('sort_order'),
  ]);
  const p = profile.data as { overview: string | null; compulsory_notes: string | null; literacy_rate_pct: number | null; literacy_rate_year: number | null } | null;
  return {
    overview,
    profileText: p?.overview ?? null,
    compulsoryNotes: p?.compulsory_notes ?? null,
    stages: ((stages.data ?? []) as EducationStage[]).map((s) => ({
      ...s,
      start_age: s.start_age == null ? null : Number(s.start_age),
      end_age: s.end_age == null ? null : Number(s.end_age),
    })),
    schoolTypes: ((types.data ?? []) as unknown as { local_name: string | null; description: string | null; number_of_schools: number | null; school_types: { label: string } | null }[]).map(
      (t) => ({ label: titleCase(t.school_types?.label) ?? '', local_name: t.local_name, description: t.description, number_of_schools: t.number_of_schools }),
    ),
    literacy: p?.literacy_rate_pct != null ? { pct: Number(p.literacy_rate_pct), year: p.literacy_rate_year } : null,
  };
}

// -----------------------------------------------------------------------------
// Country breakdowns and data-quality figures (migration 15 views)
// -----------------------------------------------------------------------------

export interface ManagementCount {
  label: string;
  code: string | null;
  institutions: number;
}

/** Institutions of one country by management type ([] before migration 15). */
export async function getCountryManagement(iso2: string): Promise<ManagementCount[]> {
  'use cache';
  cacheLife('hours');
  cacheTag(DIRECTORY_CACHE_TAG);
  const { data, error } = await createPublicClient()
    .schema('edu')
    .from('v_country_management')
    .select('management_label, management_type_code, institutions')
    .eq('country_iso2', iso2);
  if (error) return [];
  return (data ?? [])
    .map((r) => ({ label: titleCase(r.management_label) ?? r.management_label, code: r.management_type_code, institutions: r.institutions }))
    .sort((a, b) => b.institutions - a.institutions);
}

export interface SourceMix {
  /** Institutions by kind of source, all active countries. */
  official: number;
  international: number;
  institution: number;
  open: number;
  none: number;
  reviewed: number;
  lastUpdated: string | null;
}

/** Where the published records come from (null before migration 15). */
export async function getSourceMix(): Promise<SourceMix | null> {
  'use cache';
  cacheLife('hours');
  cacheTag(DIRECTORY_CACHE_TAG);
  const { data, error } = await createPublicClient().schema('edu').from('v_source_mix').select('source_type_code, institutions, reviewed, last_updated');
  if (error || !data) return null;
  const mix: SourceMix = { official: 0, international: 0, institution: 0, open: 0, none: 0, reviewed: 0, lastUpdated: null };
  for (const r of data) {
    if (r.source_type_code === 'none') mix.none += r.institutions;
    else mix[sourceKind(r.source_type_code)] += r.institutions;
    mix.reviewed += r.reviewed;
    if (r.last_updated && (!mix.lastUpdated || r.last_updated > mix.lastUpdated)) mix.lastUpdated = r.last_updated;
  }
  return mix;
}
