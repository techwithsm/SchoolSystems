import { Suspense } from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { connection } from 'next/server';
import { InstitutionDetailView } from '@/components/institution-detail';
import { InstitutionLogo } from '@/components/institution-logo';
import { InstitutionsMap } from '@/components/map/institutions-map';
import { NearMeButton } from '@/components/near-me-button';
import { ShortlistButton } from '@/components/shortlist';
import { SkeletonCards, SkeletonPanel } from '@/components/skeletons';
import { typeStyle } from '@/components/type-style';
import {
  buildOptions,
  filtersToHref,
  getFacets,
  getInstitution,
  getManagementOptions,
  getNearby,
  hasAnyFilter,
  PAGE_SIZE,
  parseFilters,
  searchInstitutions,
  type Filters,
  type InstitutionRow,
  type Sort,
} from '@/lib/directory';
import { SearchForm } from './search-form';
import { SortSelect } from './toolbar';

const fmt = new Intl.NumberFormat('en');

export const metadata: Metadata = {
  title: 'Search schools, colleges and universities',
  description: 'Search and filter institutions by name, country, state, city, type and management, or explore them on a map.',
};

export default function SearchPage({ searchParams }: PageProps<'/search'>) {
  return (
    <main className="mx-auto w-full max-w-[1600px] px-4 py-6">
      <header className="mb-5">
        <h1 className="text-2xl font-semibold tracking-tight text-sky-950 sm:text-3xl">Find a school, college or university</h1>
        <p className="text-sky-700">Filter on the left, pick a result to see its details. No sign-up needed.</p>
      </header>
      <Suspense fallback={<SkeletonCards />}>
        <SearchArea searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

const SORT_LABELS: Record<Sort, string> = {
  relevance: 'Best match',
  name: 'Name A–Z',
  newest: 'Newest first',
  oldest: 'Oldest first',
  nearest: 'Nearest first',
};

/** Reads the URL, so it renders per request behind the Suspense boundary. */
async function SearchArea({ searchParams }: { searchParams: PageProps<'/search'>['searchParams'] }) {
  const filters = parseFilters(await searchParams);
  await connection();

  let facets, management;
  try {
    [facets, management] = await Promise.all([getFacets(), getManagementOptions()]);
  } catch (err) {
    console.error(err);
    return <Notice>The directory is not available right now. Please try again later.</Notice>;
  }

  const options = buildOptions(facets, filters);
  if (options.total === 0) return <Notice>No institutions have been published yet. Please check back soon.</Notice>;

  const searchKey = filtersToHref({ ...filters, sel: '', page: 1 });
  // Form re-created only when a non-text filter changes (typing keeps focus).
  const formKey = [filters.country, filters.state, filters.type, filters.management, filters.sort, filters.view, filters.near?.lat].join('|');
  const sorts = (Object.keys(SORT_LABELS) as Sort[]).filter((s) => (s === 'nearest' ? !!filters.near : s === 'relevance' ? !!filters.q : true));
  const listHref = filtersToHref(filters, { view: 'list', sel: '' });
  const mapHref = filtersToHref(filters, { view: 'map', sel: '', page: 1 });
  const baseParams = new URLSearchParams(filtersToHref({ ...filters, sel: '', page: 1, near: null }).split('?')[1] ?? '').toString();

  return (
    <div className="grid gap-4 sm:grid-cols-[220px_minmax(0,1fr)] lg:grid-cols-[250px_minmax(0,1fr)_minmax(0,1.1fr)] lg:gap-5">
      {/* Left: filters */}
      <aside className="panel-scroll sm:sticky sm:top-4 sm:max-h-[calc(100vh-2rem)] sm:self-start sm:overflow-auto">
        <SearchForm key={formKey} filters={filters} management={management} {...options} />
      </aside>

      {/* Middle: toolbar + results or map */}
      <section aria-label="Search results" className="min-w-0 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-cyan-100 bg-white px-3 py-2 shadow-sm">
          <div className="inline-flex rounded-lg bg-sky-50 p-0.5 text-sm" role="tablist" aria-label="View">
            <Link href={listHref} role="tab" aria-selected={filters.view === 'list'} className={tabClass(filters.view === 'list')}>
              ☰ List
            </Link>
            <Link href={mapHref} role="tab" aria-selected={filters.view === 'map'} className={tabClass(filters.view === 'map')}>
              🗺️ Map
            </Link>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <NearMeButton baseParams={baseParams} label={filters.near ? '📍 Update my location' : '📍 Near me'} />
            {filters.near && (
              <Link href={filtersToHref(filters, { near: null, sort: filters.q ? 'relevance' : 'name', page: 1 })} className="text-xs text-sky-700 underline">
                Clear location
              </Link>
            )}
            {filters.view === 'list' && (
              <SortSelect
                value={filters.sort}
                options={sorts.map((s) => ({ value: s, label: SORT_LABELS[s], href: filtersToHref(filters, { sort: s, page: 1 }) }))}
              />
            )}
          </div>
        </div>

        {filters.view === 'map' ? (
          <InstitutionsMap
            query={new URLSearchParams(filtersToHref({ ...filters, view: 'list', sel: '', page: 1 }).split('?')[1] ?? '').toString()}
            selectHrefBase={filtersToHref({ ...filters, sel: '' })}
            nearLat={filters.near?.lat ?? null}
            nearLng={filters.near?.lng ?? null}
          />
        ) : (
          <Suspense key={`results:${searchKey}:${filters.sort}:${filters.page}`} fallback={<SkeletonCards />}>
            <Results filters={filters} />
          </Suspense>
        )}

        {/* Map view on phones/tablets: details under the map. */}
        {filters.view === 'map' && filters.sel && (
          <div className="lg:hidden">
            <Suspense fallback={<SkeletonPanel />}>
              <DetailPanel filters={filters} />
            </Suspense>
          </div>
        )}
      </section>

      {/* Right (desktop): details of the selected institution */}
      <aside
        aria-label="Details"
        className="panel-scroll hidden lg:sticky lg:top-4 lg:block lg:max-h-[calc(100vh-2rem)] lg:self-start lg:overflow-auto"
      >
        {filters.sel ? (
          <Suspense key={`panel:${filters.sel}`} fallback={<SkeletonPanel />}>
            <DetailPanel filters={filters} />
          </Suspense>
        ) : (
          <EmptyPanel />
        )}
      </aside>
    </div>
  );
}

const tabClass = (active: boolean) =>
  `rounded-md px-3 py-1 font-medium ${active ? 'bg-white text-teal-800 shadow-sm' : 'text-sky-700 hover:text-teal-800'}`;

async function Results({ filters }: { filters: Filters }) {
  let result;
  try {
    result = await searchInstitutions(filters);
  } catch (err) {
    console.error(err);
    return <Notice>Search failed. Please try again.</Notice>;
  }
  const { rows, total } = result;
  if (total === 0) {
    return (
      <Notice>
        No results{hasAnyFilter(filters) ? ' for these filters' : ''}. Try a shorter name, check the spelling, or remove a filter.
      </Notice>
    );
  }

  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const start = (filters.page - 1) * PAGE_SIZE + 1;
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="text-sm text-sky-800">
          <span className="text-lg font-semibold text-sky-950">{fmt.format(total)}</span> Result{total === 1 ? '' : 's'}
          {rows.length > 0 && (
            <span className="text-sky-600">
              {' '}
              · {fmt.format(start)}–{fmt.format(start + rows.length - 1)}
            </span>
          )}
        </p>
        <ActiveFilters filters={filters} />
      </div>

      <ul className="space-y-2">
        {rows.map((r) => {
          const selected = r.id === filters.sel;
          return (
            <li key={r.id}>
              <ResultCard row={r} selected={selected} href={filtersToHref(filters, { sel: selected ? '' : r.id })} />
              {selected && (
                <div className="mt-2 lg:hidden">
                  <Suspense fallback={<SkeletonPanel />}>
                    <DetailPanel filters={filters} />
                  </Suspense>
                </div>
              )}
            </li>
          );
        })}
      </ul>

      <Pagination filters={filters} pages={pages} />
    </div>
  );
}

function ResultCard({ row, selected, href }: { row: InstitutionRow; selected: boolean; href: string }) {
  const style = typeStyle(row.school_type_code);
  const place = [row.city ?? row.district, row.subdivision_name, row.country_name].filter(Boolean).join(', ');
  const meta = [row.local_type, row.management_label, row.year_established ? `Est. ${row.year_established}` : null].filter(Boolean);
  return (
    <div
      className={`group relative flex gap-3 rounded-xl border bg-white p-4 shadow-sm transition ${
        selected ? 'border-teal-400 bg-gradient-to-r from-cyan-50 to-white ring-2 ring-cyan-200' : 'border-cyan-100 hover:border-cyan-300 hover:shadow-md'
      }`}
    >
      <span className={`absolute inset-y-3 left-0 w-1 rounded-r ${style.accent}`} aria-hidden />
      <InstitutionLogo name={row.name} website={row.website} typeCode={row.school_type_code} />
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-3">
          <Link href={href} scroll={false} aria-current={selected ? 'true' : undefined} className="after:absolute after:inset-0">
            <h2 className={`font-semibold leading-snug ${selected ? 'text-teal-800' : 'text-sky-950 group-hover:text-teal-700'}`}>{row.name}</h2>
          </Link>
          <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium ${style.badge}`}>{style.short}</span>
        </div>
        {place && (
          <p className="mt-1 text-sm text-sky-700">
            📍 {place}
            {row.distance_km != null && <span className="ml-1 font-medium text-teal-700">· {row.distance_km < 1 ? '<1' : Math.round(row.distance_km)} km</span>}
          </p>
        )}
        <div className="mt-1 flex items-center justify-between gap-2">
          {meta.length > 0 ? <p className="line-clamp-1 text-xs text-sky-600">{meta.join(' · ')}</p> : <span />}
          <span className="relative z-10 flex items-center gap-1.5">
            {row.phone && <span title="Phone available" aria-label="Phone available">📞</span>}
            {row.website && <span title="Website available" aria-label="Website available">🌐</span>}
            <ShortlistButton compact item={{ id: row.id, name: row.name, place }} />
          </span>
        </div>
      </div>
    </div>
  );
}

async function DetailPanel({ filters }: { filters: Filters }) {
  let d;
  try {
    d = await getInstitution(filters.sel);
  } catch (err) {
    console.error(err);
    return <Notice>Could not load the details. Please try again.</Notice>;
  }
  if (!d) return <Notice>This institution could not be found.</Notice>;
  const nearby = await getNearby(d.id);
  return (
    <div className="space-y-2">
      <InstitutionDetailView
        d={d}
        variant="panel"
        nearby={nearby}
        hrefFor={(id) => filtersToHref(filters, { sel: id })}
        closeHref={filtersToHref(filters, { sel: '' })}
      />
    </div>
  );
}

function EmptyPanel() {
  return (
    <div className="grid min-h-64 place-items-center rounded-2xl border-2 border-dashed border-cyan-200 bg-white/60 p-8 text-center">
      <div>
        <div className="mx-auto mb-3 grid h-14 w-14 place-items-center rounded-full bg-gradient-to-br from-sky-100 to-teal-100 text-2xl">🏫</div>
        <p className="font-medium text-sky-900">Select a result</p>
        <p className="text-sm text-sky-600">Its address, contacts, map and nearby institutions will appear here.</p>
      </div>
    </div>
  );
}

function ActiveFilters({ filters }: { filters: Filters }) {
  const chips: { label: string; href: string }[] = [];
  if (filters.q) chips.push({ label: `“${filters.q}”`, href: filtersToHref(filters, { q: '', page: 1, sel: '' }) });
  if (filters.place) chips.push({ label: filters.place, href: filtersToHref(filters, { place: '', page: 1, sel: '' }) });
  if (filters.near) chips.push({ label: 'Near me', href: filtersToHref(filters, { near: null, sort: filters.q ? 'relevance' : 'name', page: 1, sel: '' }) });
  if (chips.length === 0) return null;
  return (
    <div className="flex flex-wrap gap-1.5">
      {chips.map((c) => (
        <Link key={c.label} href={c.href} className="rounded-full bg-cyan-100 px-2.5 py-0.5 text-xs font-medium text-cyan-900 hover:bg-cyan-200" aria-label={`Remove filter ${c.label}`}>
          {c.label} ×
        </Link>
      ))}
    </div>
  );
}

function Pagination({ filters, pages }: { filters: Filters; pages: number }) {
  if (pages <= 1) return null;
  const prev = filters.page > 1 ? filtersToHref(filters, { page: filters.page - 1, sel: '' }) : null;
  const next = filters.page < pages ? filtersToHref(filters, { page: filters.page + 1, sel: '' }) : null;
  const linkClass =
    'rounded-lg border border-cyan-200 bg-white px-3 py-1.5 text-sm font-medium text-teal-800 shadow-sm hover:border-teal-400 hover:bg-cyan-50';
  return (
    <nav aria-label="Pages" className="flex items-center justify-between pt-2">
      {prev ? (
        <Link href={prev} className={linkClass}>
          ← Previous
        </Link>
      ) : (
        <span />
      )}
      <span className="text-sm text-sky-700">
        Page {fmt.format(filters.page)} of {fmt.format(pages)}
      </span>
      {next ? (
        <Link href={next} className={linkClass}>
          Next →
        </Link>
      ) : (
        <span />
      )}
    </nav>
  );
}

function Notice({ children }: { children: React.ReactNode }) {
  return <p className="rounded-xl border border-cyan-100 bg-white p-4 text-sky-800">{children}</p>;
}
