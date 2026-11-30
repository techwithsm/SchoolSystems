import { Suspense } from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { connection } from 'next/server';
import { AlertTriangle, ArrowRight, Info, Plus, X } from 'lucide-react';
import { EducationTimeline } from '@/components/education-timeline';
import { SkeletonBlock } from '@/components/skeletons';
import { GROUP_LABELS, INDICATOR, yearSpread, type IndicatorDef } from '@/lib/indicators';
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
  // One series per indicator: a value and a reference year per chosen country.
  type Point = { value: number | null; year: number | null; text?: string };
  const series: { def: IndicatorDef; points: Point[]; max: number; fmt: (v: number) => string }[] = [
    {
      def: INDICATOR.compulsory_years,
      points: details.map(({ overview: c }) => ({
        value: c.compulsory_years,
        year: null,
        text:
          c.compulsory_years != null && c.compulsory_start_age != null && c.compulsory_end_age != null
            ? `ages ${c.compulsory_start_age}–${c.compulsory_end_age}`
            : undefined,
      })),
      max: 15,
      fmt: (v: number) => `${v} years`,
    },
    {
      def: INDICATOR.private_enrollment_pct,
      points: details.map(({ overview: c }) => ({ value: num(c.private_enrollment_pct), year: c.private_enrollment_year })),
      max: 100,
      fmt: (v: number) => `${v.toFixed(1)}%`,
    },
    {
      def: INDICATOR.public_spending_pct_gdp,
      points: details.map(({ overview: c }) => ({ value: num(c.public_spending_pct_gdp), year: c.public_spending_year })),
      max: 8,
      fmt: (v: number) => `${v.toFixed(1)}% of GDP`,
    },
    {
      def: INDICATOR.literacy_rate_pct,
      points: details.map((d) => ({ value: d.literacy?.pct ?? null, year: d.literacy?.year ?? null })),
      max: 100,
      fmt: (v: number) => `${v.toFixed(1)}%`,
    },
  ].filter((x) => x.points.some((pt) => pt.value != null));
  const groups = (['structure', 'spending', 'outcomes'] as const)
    .map((g) => ({ g, items: series.filter((x) => x.def.group === g) }))
    .filter((x) => x.items.length > 0);
  const schoolYears = details.map(({ overview: c }) =>
    c.academic_year_start_month ? `${MONTHS[c.academic_year_start_month - 1]}${c.academic_year_end_month ? `–${MONTHS[c.academic_year_end_month - 1]}` : ''}` : null,
  );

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
          {/* Indicators, grouped; each with its definition, source and years */}
          {groups.map(({ g, items }) => (
            <section key={g} aria-labelledby={`grp-${g}`} className="space-y-3">
              <h2 id={`grp-${g}`} className="section-title">
                {GROUP_LABELS[g]}
              </h2>
              <div className="grid gap-4 lg:grid-cols-2">
                {items.map(({ def, points, max, fmt }) => (
                  <IndicatorCard key={def.key} def={def}>
                    <ul className="space-y-3">
                      {points.map((pt, i) => (
                        <li key={details[i].overview.iso2} className="grid grid-cols-[minmax(0,110px)_1fr] items-center gap-3 sm:grid-cols-[140px_1fr]">
                          <span className="truncate text-sm font-medium text-ink">{details[i].overview.name}</span>
                          {pt.value != null ? (
                            <div>
                              <div className="flex items-baseline justify-between gap-2 text-sm">
                                <span className="font-semibold text-ink">
                                  {fmt(pt.value)}
                                  {pt.text && <span className="font-normal text-muted"> · {pt.text}</span>}
                                </span>
                                {pt.year && <span className="text-xs text-muted">{pt.year}</span>}
                              </div>
                              <div className="mt-1 h-2 rounded-full bg-subtle" aria-hidden>
                                <div className="h-full rounded-full bg-brand-600" style={{ width: `${Math.min(100, (pt.value / Math.max(max, ...points.map((x) => x.value ?? 0))) * 100)}%` }} />
                              </div>
                            </div>
                          ) : (
                            <span className="text-sm text-muted">Not reported</span>
                          )}
                        </li>
                      ))}
                    </ul>
                    {yearSpread(points.map((pt) => pt.year)) && (
                      <p className="mt-3 flex items-start gap-1.5 text-xs text-warning">
                        <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
                        {yearSpread(points.map((pt) => pt.year))}
                      </p>
                    )}
                  </IndicatorCard>
                ))}
              </div>
            </section>
          ))}

          {/* Facts that are not on a scale */}
          <section aria-labelledby="dir-title" className="card overflow-hidden">
            <h2 id="dir-title" className="section-title border-b border-line px-5 py-4">
              In our directory
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[480px] text-sm">
                <thead>
                  <tr className="bg-subtle text-left">
                    <th scope="col" className="w-48 px-5 py-3">
                      <span className="sr-only">Measure</span>
                    </th>
                    {details.map(({ overview: c }) => (
                      <th key={c.iso2} scope="col" className="px-5 py-3 font-semibold text-navy-900">
                        <Link href={`/countries/${c.iso2.toLowerCase()}`} className="hover:text-brand-700 hover:underline">
                          {c.name}
                        </Link>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  <tr>
                    <th scope="row" className="px-5 py-3 text-left font-medium text-muted">Institutions listed</th>
                    {details.map(({ overview: c }) => (
                      <td key={c.iso2} className="px-5 py-3 font-medium text-ink">
                        {(inst.get(c.iso2)?.institutions ?? 0).toLocaleString('en')}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <th scope="row" className="px-5 py-3 text-left font-medium text-muted">of which universities</th>
                    {details.map(({ overview: c }) => (
                      <td key={c.iso2} className="px-5 py-3 font-medium text-ink">
                        {(inst.get(c.iso2)?.universities ?? 0).toLocaleString('en')}
                      </td>
                    ))}
                  </tr>
                  {schoolYears.some(Boolean) && (
                    <tr>
                      <th scope="row" className="px-5 py-3 text-left font-medium text-muted">School year</th>
                      {schoolYears.map((v, i) => (
                        <td key={i} className="px-5 py-3 font-medium text-ink">
                          {v ?? <span className="font-normal text-muted">Not reported</span>}
                        </td>
                      ))}
                    </tr>
                  )}
                  <tr>
                    <th scope="row" className="px-5 py-3 text-left font-medium text-muted">
                      <span className="sr-only">Explore</span>
                    </th>
                    {details.map(({ overview: c }) => (
                      <td key={c.iso2} className="px-5 py-3">
                        <Link href={`/search?country=${c.iso2}`} className="link inline-flex items-center gap-1">
                          Browse <ArrowRight className="h-3.5 w-3.5" aria-hidden />
                        </Link>
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
            <p className="border-t border-line px-5 py-3 text-xs text-muted">
              Counts of records in this directory, not official national totals: coverage differs by country.{' '}
              <Link href="/methodology#coverage" className="link">
                About coverage
              </Link>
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

function num(v: number | string | null | undefined): number | null {
  return v == null ? null : Number(v);
}

function IndicatorCard({ def, children }: { def: IndicatorDef; children: React.ReactNode }) {
  return (
    <div className="card p-5">
      <h3 className="font-semibold text-navy-900">
        {def.label} <span className="text-sm font-normal text-muted">({def.unit})</span>
      </h3>
      <p className="mt-1 text-xs leading-relaxed text-muted">{def.definition}</p>
      <div className="mt-4">{children}</div>
      <p className="mt-4 border-t border-line pt-3 text-xs text-muted">
        Source:{' '}
        <a href={def.sourceUrl} target="_blank" rel="noopener noreferrer" className="link">
          {def.source}
        </a>
      </p>
    </div>
  );
}

function listNames(names: string[]): string {
  return names.length <= 1 ? (names[0] ?? '') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}

