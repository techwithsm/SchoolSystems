import { Suspense } from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { connection } from 'next/server';
import { ArrowRight, Info, Plus, X } from 'lucide-react';
import { CountryMark } from '@/components/country-mark';
import { EducationTimeline } from '@/components/education-timeline';
import { SkeletonBlock } from '@/components/skeletons';
import { getCountryDetail, getCountryOverviews, getSiteStats, type CountryDetail, type CountryOverview } from '@/lib/directory';

export const metadata: Metadata = {
  title: 'Education systems compared',
  description:
    'Compare how education works across countries: compulsory schooling, school year, public spending on education, private schooling and institutions.',
};

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MAX_COMPARE = 4;

export default function EducationSystemsPage({ searchParams }: PageProps<'/education-systems'>) {
  return (
    <main className="mx-auto w-full max-w-6xl space-y-8 px-4 py-8 sm:py-10">
      <header className="max-w-3xl">
        <p className="eyebrow">Education Systems</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-navy-900 sm:text-4xl">How education works, country by country</h1>
        <p className="mt-3 text-muted">
          Compare compulsory schooling, public spending and the institutions in our directory for up to {MAX_COMPARE} countries. Every figure comes from a
          cited source.
        </p>
      </header>
      <Suspense fallback={<SkeletonBlock className="h-[60vh]" />}>
        <Compare searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

interface Measure {
  label: string;
  values: React.ReactNode[];
}

async function Compare({ searchParams }: { searchParams: PageProps<'/education-systems'>['searchParams'] }) {
  const sp = await searchParams;
  await connection();
  let countries: CountryOverview[];
  let stats;
  try {
    [countries, stats] = await Promise.all([getCountryOverviews(), getSiteStats()]);
  } catch (err) {
    console.error(err);
    return <p className="card p-5 text-ink">Country data is not available right now. Please try again later.</p>;
  }
  if (!countries.length) return <p className="card p-5 text-ink">No countries have been published yet.</p>;

  const inst = new Map(stats.countries.map((c) => [c.iso2, c]));
  const known = new Set(countries.map((c) => c.iso2));
  const raw = (Array.isArray(sp.c) ? sp.c.join(',') : (sp.c ?? '')).toUpperCase();
  const add = (Array.isArray(sp.add) ? sp.add[0] : (sp.add ?? '')).toUpperCase();
  let picked = [...new Set([...raw.split(','), add].filter((x) => known.has(x)))].slice(0, MAX_COMPARE);
  if (!picked.length) {
    // Default: the three countries with the most institutions.
    picked = [...countries]
      .sort((a, b) => (inst.get(b.iso2)?.institutions ?? 0) - (inst.get(a.iso2)?.institutions ?? 0))
      .slice(0, 3)
      .map((c) => c.iso2);
  }
  const details = (await Promise.all(picked.map((iso) => getCountryDetail(iso).catch(() => null)))).filter((d): d is CountryDetail => !!d);
  const byContinent = [...countries.reduce((m, c) => m.set(c.continent_name, [...(m.get(c.continent_name) ?? []), c]), new Map<string, CountryOverview[]>())]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([k, list]) => [k, [...list].sort((a, b) => a.name.localeCompare(b.name))] as const);
  const hrefWith = (list: string[]) => (list.length ? `/education-systems?c=${list.join(',')}` : '/education-systems');
  const maxSpend = Math.max(1, ...countries.map((c) => Number(c.public_spending_pct_gdp ?? 0)));
  const maxYears = Math.max(15, ...details.map((d) => d.overview.compulsory_years ?? 0));

  // Every measure once; rows that no chosen country has data for are left out.
  const raws: { label: string; get: (d: CountryDetail) => React.ReactNode | null }[] = [
    {
      label: 'Compulsory school ages',
      get: ({ overview: c }) => (c.compulsory_start_age != null && c.compulsory_end_age != null ? `${c.compulsory_start_age}–${c.compulsory_end_age}` : null),
    },
    { label: 'Years of compulsory education', get: ({ overview: c }) => (c.compulsory_years != null ? `${c.compulsory_years} years` : null) },
    {
      label: 'School year',
      get: ({ overview: c }) =>
        c.academic_year_start_month ? `${MONTHS[c.academic_year_start_month - 1]}${c.academic_year_end_month ? `–${MONTHS[c.academic_year_end_month - 1]}` : ''}` : null,
    },
    {
      label: 'Public spending on education',
      get: ({ overview: c }) =>
        c.public_spending_pct_gdp != null ? (
          <span className="block">
            {Number(c.public_spending_pct_gdp).toFixed(1)}% of GDP <span className="font-normal text-muted">({c.public_spending_year})</span>
            <span className="mt-1.5 block h-1.5 w-full max-w-40 rounded-full bg-subtle">
              <span className="block h-full rounded-full bg-brand-600" style={{ width: `${(Number(c.public_spending_pct_gdp) / maxSpend) * 100}%` }} />
            </span>
          </span>
        ) : null,
    },
    {
      label: 'Primary pupils in private schools',
      get: ({ overview: c }) =>
        c.private_enrollment_pct != null ? (
          <>
            {Number(c.private_enrollment_pct).toFixed(1)}% <span className="font-normal text-muted">({c.private_enrollment_year})</span>
          </>
        ) : null,
    },
    {
      label: 'Adult literacy',
      get: (d) =>
        d.literacy ? (
          <>
            {d.literacy.pct.toFixed(1)}%{d.literacy.year && <span className="font-normal text-muted"> ({d.literacy.year})</span>}
          </>
        ) : null,
    },
    { label: 'Institutions in our directory', get: ({ overview: c }) => (inst.get(c.iso2)?.institutions ?? 0).toLocaleString('en') },
    { label: 'Universities in our directory', get: ({ overview: c }) => (inst.get(c.iso2)?.universities ?? 0).toLocaleString('en') },
  ];
  const measures: Measure[] = raws
    .map((m) => ({ label: m.label, values: details.map((d) => m.get(d)) }))
    .filter((m) => m.values.some((v) => v != null));

  const withStages = details.filter((d) => d.stages.length > 0);
  const withoutStages = details.filter((d) => d.stages.length === 0);

  return (
    <div className="space-y-6">
      {/* Country picker: plain links, works without JavaScript */}
      <section aria-labelledby="pick-title" className="card p-4 sm:p-5">
        <h2 id="pick-title" className="text-sm font-semibold text-ink">
          Countries to compare <span className="font-normal text-muted">({picked.length} of {MAX_COMPARE})</span>
        </h2>
        <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <ul className="flex flex-wrap gap-2">
            {picked.map((iso) => {
              const c = countries.find((x) => x.iso2 === iso)!;
              return (
                <li key={iso}>
                  <Link
                    href={hrefWith(picked.filter((x) => x !== iso))}
                    scroll={false}
                    aria-label={`Remove ${c.name}`}
                    className="chip-active py-1.5 hover:bg-brand-100"
                  >
                    {c.name}
                    <X className="h-3.5 w-3.5" aria-hidden />
                  </Link>
                </li>
              );
            })}
          </ul>
          {picked.length < MAX_COMPARE && (
            <form action="/education-systems" className="flex shrink-0 gap-2">
              {picked.length > 0 && <input type="hidden" name="c" value={picked.join(',')} />}
              <label htmlFor="add-country" className="sr-only">
                Add a country
              </label>
              <select id="add-country" name="add" required defaultValue="" className="input w-auto py-1.5">
                <option value="" disabled>
                  Add a country…
                </option>
                {byContinent.map(([continent, list]) => (
                  <optgroup key={continent} label={continent}>
                    {list
                      .filter((c) => !picked.includes(c.iso2))
                      .map((c) => (
                        <option key={c.iso2} value={c.iso2}>
                          {c.name}
                        </option>
                      ))}
                  </optgroup>
                ))}
              </select>
              <button type="submit" className="btn-secondary py-1.5">
                <Plus className="h-4 w-4" aria-hidden /> Add
              </button>
            </form>
          )}
        </div>
      </section>

      {details.length === 0 ? (
        <p className="card p-6 text-center text-muted">Choose at least one country above to see its education system.</p>
      ) : (
        <>
          {/* Compulsory schooling length */}
          {details.some((d) => d.overview.compulsory_years != null) && (
            <section aria-labelledby="years-title" className="card p-5 sm:p-6">
              <h2 id="years-title" className="section-title">
                Years of compulsory education
              </h2>
              <p className="mt-1 text-sm text-muted">How many years children must attend school.</p>
              <div className="mt-5 space-y-3">
                {details.map(({ overview: c }) => (
                  <div key={c.iso2} className="grid grid-cols-[minmax(0,120px)_1fr] items-center gap-3 sm:grid-cols-[180px_1fr]">
                    <span className="truncate text-sm font-medium text-ink">{c.name}</span>
                    <div className="relative h-8 rounded-md bg-subtle">
                      {c.compulsory_years != null ? (
                        <div
                          className="absolute inset-y-0 left-0 flex min-w-fit items-center whitespace-nowrap rounded-md bg-brand-600 px-2.5 text-xs font-semibold text-white"
                          style={{ width: `${(c.compulsory_years / maxYears) * 100}%` }}
                        >
                          {c.compulsory_years} years
                          {c.compulsory_start_age != null && c.compulsory_end_age != null ? ` · ages ${c.compulsory_start_age}–${c.compulsory_end_age}` : ''}
                        </div>
                      ) : (
                        <span className="absolute inset-0 grid place-items-center text-xs text-muted">Not available</span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Side by side: a table on larger screens */}
          <section aria-labelledby="facts-title" className="card overflow-hidden">
            <h2 id="facts-title" className="section-title border-b border-line px-5 py-4">
              Side by side
            </h2>
            <div className="hidden md:block">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-subtle text-left">
                    <th scope="col" className="w-56 px-5 py-3">
                      <span className="sr-only">Measure</span>
                    </th>
                    {details.map(({ overview: c }) => (
                      <th key={c.iso2} scope="col" className="px-5 py-3 font-semibold text-navy-900">
                        <Link href={`/countries/${c.iso2.toLowerCase()}`} className="inline-flex items-center gap-2 hover:text-brand-700 hover:underline">
                          <CountryMark iso2={c.iso2} size="sm" /> {c.name}
                        </Link>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {measures.map((m) => (
                    <tr key={m.label}>
                      <th scope="row" className="px-5 py-3 text-left font-medium text-muted">
                        {m.label}
                      </th>
                      {m.values.map((v, i) => (
                        <td key={i} className="px-5 py-3 align-top font-medium text-ink">
                          {v ?? <NotAvailable />}
                        </td>
                      ))}
                    </tr>
                  ))}
                  <tr>
                    <th scope="row" className="px-5 py-3 text-left font-medium text-muted">
                      <span className="sr-only">Explore</span>
                    </th>
                    {details.map(({ overview: c }) => (
                      <td key={c.iso2} className="px-5 py-3">
                        <Link href={`/search?country=${c.iso2}`} className="link inline-flex items-center gap-1 text-sm">
                          Browse institutions <ArrowRight className="h-3.5 w-3.5" aria-hidden />
                        </Link>
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>

            {/* Phones: one block per measure, every country listed */}
            <dl className="divide-y divide-line md:hidden">
              {measures.map((m) => (
                <div key={m.label} className="px-5 py-4">
                  <dt className="text-xs font-semibold uppercase tracking-wide text-muted">{m.label}</dt>
                  <dd className="mt-2 space-y-2">
                    {m.values.map((v, i) => (
                      <div key={details[i].overview.iso2} className="grid grid-cols-[minmax(0,110px)_1fr] gap-3 text-sm">
                        <span className="truncate text-muted">{details[i].overview.name}</span>
                        <span className="font-medium text-ink">{v ?? <NotAvailable />}</span>
                      </div>
                    ))}
                  </dd>
                </div>
              ))}
            </dl>

            <p className="border-t border-line px-5 py-3 text-xs text-muted">
              Sources: World Bank and UNESCO Institute for Statistics (country indicators, year in brackets), national and open datasets (institutions). Figures
              are imported automatically and awaiting review.
            </p>
          </section>

          {/* Stage-by-stage pathways, only where researched */}
          <section aria-labelledby="stages-title" className="space-y-4">
            <h2 id="stages-title" className="section-title">
              Education pathway, stage by stage
            </h2>
            {withStages.length > 0 && (
              <div className="grid gap-4 lg:grid-cols-2">
                {withStages.map((d) => (
                  <div key={d.overview.iso2} className="card p-5">
                    <p className="font-semibold text-navy-900">{d.overview.name}</p>
                    <div className="mt-4">
                      <EducationTimeline stages={d.stages} compulsoryStart={d.overview.compulsory_start_age} compulsoryEnd={d.overview.compulsory_end_age} />
                    </div>
                  </div>
                ))}
              </div>
            )}
            {withoutStages.length > 0 && (
              <p className="card flex items-start gap-3 p-5 text-sm text-muted">
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" aria-hidden />
                <span>
                  The stage-by-stage profile (pre-primary to doctorate) is not yet researched for {listNames(withoutStages.map((d) => d.overview.name))}. We only
                  publish stages that are backed by an official source.
                </span>
              </p>
            )}
          </section>
        </>
      )}
    </div>
  );
}

function listNames(names: string[]): string {
  return names.length <= 1 ? (names[0] ?? '') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}

function NotAvailable() {
  return <span className="font-normal text-muted">Not available</span>;
}
