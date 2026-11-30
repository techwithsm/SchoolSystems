import { Suspense } from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { connection } from 'next/server';
import { ChevronLeft, ChevronRight, SearchX, X } from 'lucide-react';
import { InstitutionsMap } from '@/components/map/institutions-map';
import { NearMeButton } from '@/components/near-me-button';
import { SkeletonCards } from '@/components/skeletons';
import {
  buildOptions,
  filtersToHref,
  getFacets,
  getManagementOptions,
  hasAnyFilter,
  PAGE_SIZE,
  parseFilters,
  searchInstitutions,
  type Filters,
  type Option,
  type Sort,
} from '@/lib/directory';
import { DiscoveryShell } from './discovery';
import { ResultCard } from './result-card';
import { SearchForm } from './search-form';
import { SortSelect } from './toolbar';

const fmt = new Intl.NumberFormat('en');

export const metadata: Metadata = {
  title: 'Discover colleges and universities',
  description: 'Search and filter institutions by name, country, state, city, type and management, side by side with an interactive map.',
};

export default function SearchPage({ searchParams }: PageProps<'/search'>) {
  return (
    <main>
      <h1 className="sr-only">Discover colleges and universities</h1>
      <Suspense fallback={<LoadingShell />}>
        <SearchArea searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

function LoadingShell() {
  return (
    <div className="lg:grid lg:h-[calc(100vh-var(--header-h))] lg:grid-cols-[minmax(400px,40%)_1fr]">
      <div className="space-y-3 p-4 lg:p-5">
        <div className="h-11 animate-pulse rounded-lg bg-white ring-1 ring-line" />
        <SkeletonCards />
      </div>
      <div className="hidden animate-pulse bg-[#eef2f6] lg:block" />
    </div>
  );
}

const SORT_LABELS: Record<Sort, string> = {
  relevance: 'Best match',
  name: 'Name (A–Z)',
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

  const searchKey = filtersToHref({ ...filters, sel: '', page: 1, view: 'list' });
  // Form re-created only when a non-text filter changes (typing keeps focus).
  const formKey = [filters.country, filters.state, filters.type, filters.management, filters.sort, filters.near?.lat].join('|');
  // The map shows every match; "Search this area" only narrows the list (so the map does not reload).
  const mapQuery = filtersToHref({ ...filters, sel: '', page: 1, view: 'list', area: null }).split('?')[1] ?? '';

  const panel = (
    <div className="space-y-4 p-4 lg:p-5">
      <SearchForm key={formKey} filters={filters} management={management} {...options} />
      <ActiveFilters filters={filters} options={options} management={management} />
      <Suspense key={`results:${searchKey}:${filters.sort}:${filters.page}`} fallback={<SkeletonCards />}>
        <Results filters={filters} />
      </Suspense>
    </div>
  );

  return (
    <DiscoveryShell
      initialSelected={filters.sel || null}
      initialView={filters.view}
      resultsKey={`${searchKey}:${filters.sort}:${filters.page}`}
      panel={panel}
      map={<InstitutionsMap query={mapQuery} nearLat={filters.near?.lat ?? null} nearLng={filters.near?.lng ?? null} />}
    />
  );
}

async function Results({ filters }: { filters: Filters }) {
  let result;
  try {
    result = await searchInstitutions(filters);
  } catch (err) {
    console.error(err);
    return <Notice>Search failed. Please try again.</Notice>;
  }
  const { rows, total } = result;
  const sorts = (Object.keys(SORT_LABELS) as Sort[]).filter((s) => (s === 'nearest' ? !!filters.near : s === 'relevance' ? !!filters.q : true));
  const baseParams = (filtersToHref({ ...filters, sel: '', page: 1, near: null }).split('?')[1] ?? '').toString();
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const start = (filters.page - 1) * PAGE_SIZE + 1;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted" aria-live="polite">
          <span className="font-semibold text-ink">{fmt.format(total)}</span> {total === 1 ? 'institution' : 'institutions'}
          {rows.length > 0 && pages > 1 && (
            <span>
              {' '}
              · showing {fmt.format(start)}–{fmt.format(start + rows.length - 1)}
            </span>
          )}
        </p>
        <div className="flex items-center gap-2">
          <NearMeButton baseParams={baseParams} label={filters.near ? 'Update location' : 'Near me'} />
          {total > 0 && (
            <SortSelect
              value={filters.sort}
              options={sorts.map((s) => ({ value: s, label: SORT_LABELS[s], href: filtersToHref(filters, { sort: s, page: 1, sel: '' }) }))}
            />
          )}
        </div>
      </div>

      {total === 0 ? (
        <div className="card flex flex-col items-center gap-2 px-6 py-10 text-center">
          <SearchX className="h-8 w-8 text-muted" aria-hidden />
          <p className="font-medium text-navy-900">No institutions found{hasAnyFilter(filters) ? ' for these filters' : ''}</p>
          <p className="max-w-sm text-sm text-muted">Try a shorter name, check the spelling, or remove a filter.</p>
          {hasAnyFilter(filters) && (
            <Link href="/search" className="btn-secondary btn-sm mt-2">
              Clear all filters
            </Link>
          )}
        </div>
      ) : (
        <ul className="space-y-3">
          {rows.map((r) => (
            <li key={r.id}>
              <ResultCard row={r} />
            </li>
          ))}
        </ul>
      )}

      <Pagination filters={filters} pages={pages} />
    </div>
  );
}

function ActiveFilters({ filters, options, management }: { filters: Filters; options: ReturnType<typeof buildOptions>; management: Option[] }) {
  const label = (list: Option[], v: string) => list.find((o) => o.value === v)?.label ?? v;
  const reset = { page: 1, sel: '' } as const;
  const chips: { key: string; label: string; href: string }[] = [];
  if (filters.q) chips.push({ key: 'q', label: `“${filters.q}”`, href: filtersToHref(filters, { ...reset, q: '' }) });
  if (filters.country)
    chips.push({ key: 'country', label: label(options.countries, filters.country), href: filtersToHref(filters, { ...reset, country: '', state: '' }) });
  if (filters.state) chips.push({ key: 'state', label: label(options.states, filters.state), href: filtersToHref(filters, { ...reset, state: '' }) });
  if (filters.type) chips.push({ key: 'type', label: label(options.types, filters.type), href: filtersToHref(filters, { ...reset, type: '' }) });
  if (filters.place) chips.push({ key: 'place', label: filters.place, href: filtersToHref(filters, { ...reset, place: '' }) });
  if (filters.management)
    chips.push({ key: 'management', label: label(management, filters.management), href: filtersToHref(filters, { ...reset, management: '' }) });
  if (filters.near)
    chips.push({ key: 'near', label: 'Near my location', href: filtersToHref(filters, { ...reset, near: null, sort: filters.q ? 'relevance' : 'name' }) });
  if (filters.near && filters.radius)
    chips.push({ key: 'km', label: `Within ${filters.radius} km`, href: filtersToHref(filters, { ...reset, radius: null }) });
  if (filters.yearFrom || filters.yearTo)
    chips.push({
      key: 'years',
      label: filters.yearFrom && filters.yearTo ? `Est. ${filters.yearFrom}–${filters.yearTo}` : filters.yearFrom ? `Est. ${filters.yearFrom} or later` : `Est. ${filters.yearTo} or earlier`,
      href: filtersToHref(filters, { ...reset, yearFrom: null, yearTo: null }),
    });
  if (filters.web) chips.push({ key: 'web', label: 'Has a website', href: filtersToHref(filters, { ...reset, web: false }) });
  if (filters.area) chips.push({ key: 'area', label: 'In the map area', href: filtersToHref(filters, { ...reset, area: null }) });
  if (chips.length === 0) return null;

  return (
    <div className="flex flex-wrap items-center gap-1.5" aria-label="Active filters">
      {chips.map((c) => (
        <Link key={c.key} href={c.href} scroll={false} className="chip-active hover:bg-brand-100" aria-label={`Remove filter: ${c.label}`}>
          {c.label}
          <X className="h-3 w-3" aria-hidden />
        </Link>
      ))}
      <Link href={filters.view === 'map' ? '/search?view=map' : '/search'} className="ml-1 text-xs font-medium text-muted underline-offset-2 hover:text-ink hover:underline">
        Clear all
      </Link>
    </div>
  );
}

function Pagination({ filters, pages }: { filters: Filters; pages: number }) {
  if (pages <= 1) return null;
  const prev = filters.page > 1 ? filtersToHref(filters, { page: filters.page - 1, sel: '' }) : null;
  const next = filters.page < pages ? filtersToHref(filters, { page: filters.page + 1, sel: '' }) : null;
  return (
    <nav aria-label="Pages" className="flex items-center justify-between pt-2">
      {prev ? (
        <Link href={prev} className="btn-secondary btn-sm">
          <ChevronLeft className="h-4 w-4" aria-hidden /> Previous
        </Link>
      ) : (
        <span />
      )}
      <span className="text-sm text-muted">
        Page {fmt.format(filters.page)} of {fmt.format(pages)}
      </span>
      {next ? (
        <Link href={next} className="btn-secondary btn-sm">
          Next <ChevronRight className="h-4 w-4" aria-hidden />
        </Link>
      ) : (
        <span />
      )}
    </nav>
  );
}

function Notice({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-2xl p-6">
      <p className="card p-4 text-ink">{children}</p>
    </div>
  );
}
