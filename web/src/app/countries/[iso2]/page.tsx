import { Suspense } from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { connection } from 'next/server';
import { BarList } from '@/components/bar-list';
import { EducationTimeline } from '@/components/education-timeline';
import { SkeletonBlock } from '@/components/skeletons';
import { SuggestBox } from '@/components/suggest-box';
import { Info, List, Map as MapIcon } from 'lucide-react';
import { CountryMark } from '@/components/country-mark';
import { getCountryDetail, getCountryManagement, getCountryOverviews, getFacets } from '@/lib/directory';
import { INDICATOR, type IndicatorDef } from '@/lib/indicators';

type Params = PageProps<'/countries/[iso2]'>['params'];


export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { iso2 } = await params;
  const c = (await getCountryOverviews().catch(() => [])).find((x) => x.iso2 === iso2.toUpperCase());
  if (!c) return { title: 'Country not found' };
  return {
    title: `Education in ${c.name}: system, schools and universities`,
    description: `How education works in ${c.name}: stages and ages, compulsory schooling, spending, and every listed college and university.`,
  };
}

export default function CountryPage({ params }: { params: Params }) {
  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-8">
      <Suspense fallback={<SkeletonBlock className="h-[70vh]" />}>
        <Country params={params} />
      </Suspense>
    </main>
  );
}

async function Country({ params }: { params: Params }) {
  const { iso2: raw } = await params;
  await connection();
  const iso2 = raw.toUpperCase();
  const [detail, facets, management] = await Promise.all([getCountryDetail(iso2), getFacets(), getCountryManagement(iso2)]);
  if (!detail) notFound();
  const c = detail.overview;
  const rows = facets.filter((r) => r.country_iso2 === iso2);
  const total = rows.reduce((n, r) => n + r.institutions, 0);
  const universities = rows.filter((r) => r.school_type_code === 'higher_ed_university').reduce((n, r) => n + r.institutions, 0);
  const indicators: { def: IndicatorDef; value: string; year: number | null }[] = [
    c.compulsory_years != null
      ? {
          def: INDICATOR.compulsory_years,
          value: `${c.compulsory_years}${c.compulsory_start_age != null && c.compulsory_end_age != null ? ` (ages ${c.compulsory_start_age}–${c.compulsory_end_age})` : ''}`,
          year: null,
        }
      : null,
    c.public_spending_pct_gdp != null
      ? { def: INDICATOR.public_spending_pct_gdp, value: `${Number(c.public_spending_pct_gdp).toFixed(1)}%`, year: c.public_spending_year }
      : null,
    c.private_enrollment_pct != null
      ? { def: INDICATOR.private_enrollment_pct, value: `${Number(c.private_enrollment_pct).toFixed(1)}%`, year: c.private_enrollment_year }
      : null,
    detail.literacy ? { def: INDICATOR.literacy_rate_pct, value: `${detail.literacy.pct.toFixed(1)}%`, year: detail.literacy.year } : null,
  ].filter((x): x is { def: IndicatorDef; value: string; year: number | null } => !!x);
  const managementTotal = management.reduce((n, m) => n + m.institutions, 0);

  const byState = new Map<string, { label: string; value: number; code: string }>();
  const byType = new Map<string, { label: string; value: number; code: string }>();
  for (const r of rows) {
    if (r.subdivision_code) {
      const s = byState.get(r.subdivision_code) ?? { label: r.subdivision_name ?? r.subdivision_code, value: 0, code: r.subdivision_code };
      s.value += r.institutions;
      byState.set(r.subdivision_code, s);
    }
    const t = byType.get(r.school_type_code) ?? { label: r.school_type_label, value: 0, code: r.school_type_code };
    t.value += r.institutions;
    byType.set(r.school_type_code, t);
  }

  return (
    <div className="space-y-8">
      {/* Header */}
      <header className="overflow-hidden rounded-xl bg-navy-950 p-6 text-white sm:p-8">
        <nav aria-label="Breadcrumb" className="text-sm text-white/60">
          <Link href="/countries" className="hover:text-white hover:underline">
            Explore Countries
          </Link>
          <span aria-hidden> / </span>
          <span className="text-white/90">{c.name}</span>
        </nav>
        <div className="mt-4 flex items-center gap-4">
          <CountryMark iso2={iso2} size="lg" tone="dark" />
          <div>
            <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Education in {c.name}</h1>
            <p className="text-white/70">{c.region_name ?? c.continent_name}</p>
          </div>
        </div>
        <div className="mt-6 max-w-2xl">
          <SuggestBox placeholder={`Search institutions in ${c.name}`} extraParams={{ country: iso2 }} />
        </div>
      </header>

      {/* Directory counts (records we hold) */}
      <section aria-label="Institutions in the directory" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Institutions listed" value={total.toLocaleString('en')} sub="Browse all" href={`/search?country=${iso2}`} />
        <Stat label="Universities" value={universities.toLocaleString('en')} sub="Browse" href={`/search?country=${iso2}&type=higher_ed_university`} />
        <Stat label="Colleges & institutes" value={(total - universities).toLocaleString('en')} sub="Browse" href={`/search?country=${iso2}&type=higher_ed_college`} />
        <Stat label="States / regions covered" value={String(byState.size)} />
      </section>

      {/* Education indicators: value, year, definition, source */}
      {indicators.length > 0 && (
        <section aria-labelledby="ind-title" className="space-y-3">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <h2 id="ind-title" className="section-title">
              Education indicators
            </h2>
            <Link href={`/education-systems?c=${iso2}`} className="link text-sm">
              Compare with other countries
            </Link>
          </div>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {indicators.map(({ def, value, year }) => (
              <li key={def.key} className="card flex flex-col p-4 sm:p-5">
                <p className="text-xs font-medium text-muted">{def.label}</p>
                <p className="mt-1.5 text-2xl font-semibold tracking-tight text-navy-900">{value}</p>
                <p className="mt-0.5 text-xs text-muted">
                  {def.unit}
                  {year ? ` · ${year}` : ''}
                </p>
                <p className="mt-3 flex-1 text-xs leading-relaxed text-muted">{def.definition}</p>
                <a href={def.sourceUrl} target="_blank" rel="noopener noreferrer" className="link mt-2 text-xs">
                  {def.source}
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}

      {detail.profileText && (
        <section className="card p-6">
          <h2 className="mb-2 section-title">Overview</h2>
          <p className="leading-relaxed text-navy-900">{detail.profileText}</p>
        </section>
      )}

      {/* Education system */}
      <section className="card p-6">
        <h2 className="mb-1 section-title">How the education system works</h2>
        {detail.stages.length ? (
          <>
            <p className="mb-4 text-sm text-ink">Typical ages for each stage, from early childhood to university.</p>
            <EducationTimeline stages={detail.stages} compulsoryStart={c.compulsory_start_age} compulsoryEnd={c.compulsory_end_age} />
            <ul className="mt-6 grid gap-3 md:grid-cols-2">
              {detail.stages.map((s) => (
                <li key={`${s.sort_order}-${s.name}`} className="rounded-xl border border-line bg-subtle p-4">
                  <p className="font-semibold text-navy-900">
                    {s.name} {s.local_name && <span className="font-normal text-muted">({s.local_name})</span>}
                  </p>
                  <p className="text-xs text-muted">
                    {[
                      s.start_age != null && s.end_age != null ? `Ages ${s.start_age}–${s.end_age}` : null,
                      s.grades_label ? `Grades ${s.grades_label}` : null,
                      s.is_compulsory ? 'Compulsory' : null,
                      s.is_free_public ? 'Free in public institutions' : null,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                  {s.notes && <p className="mt-1 text-sm text-ink">{s.notes}</p>}
                </li>
              ))}
            </ul>
          </>
        ) : (
          <p className="mt-2 flex items-start gap-2 text-sm text-muted">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" aria-hidden />
            <span>
              The stage-by-stage profile for {c.name} is not yet researched; we only publish stages backed by an official source.{' '}
              <Link href={`/education-systems?c=${iso2}`} className="link">
                Compare {c.name} with other countries
              </Link>
              .
            </span>
          </p>
        )}
        {detail.compulsoryNotes && <p className="mt-4 rounded-lg bg-subtle p-3 text-sm text-ink">{detail.compulsoryNotes}</p>}
      </section>

      {/* Institutions charts */}
      {total > 0 && (
        <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="card min-w-0 p-6">
            <h2 className="mb-3 section-title">Institutions by state / region</h2>
            <BarList rows={[...byState.values()].map((s) => ({ label: s.label, value: s.value, href: `/search?country=${iso2}&state=${s.code}` }))} max={12} />
            {byState.size > 12 && (
              <details className="mt-2">
                <summary className="cursor-pointer text-sm font-medium text-brand-700 hover:underline">Show all {byState.size} states / regions</summary>
                <div className="mt-2">
                  <BarList
                    rows={[...byState.values()].map((s) => ({ label: s.label, value: s.value, href: `/search?country=${iso2}&state=${s.code}` }))}
                    max={byState.size}
                  />
                </div>
              </details>
            )}
            {total > [...byState.values()].reduce((n, s) => n + s.value, 0) && (
              <p className="mt-3 text-xs text-muted">
                {(total - [...byState.values()].reduce((n, s) => n + s.value, 0)).toLocaleString('en')} institutions have no state / region on record.
              </p>
            )}
          </div>
          <div className="min-w-0 space-y-6">
            <div className="card p-6">
              <h2 className="mb-3 section-title">Institutions by type</h2>
              <BarList rows={[...byType.values()].map((t) => ({ label: t.label, value: t.value, href: `/search?country=${iso2}&type=${t.code}` }))} />
            </div>
            {management.length > 0 && (
              <div className="card p-6">
                <h2 className="section-title">Institutions by management</h2>
                <p className="mb-3 mt-1 text-xs text-muted">Share of the {managementTotal.toLocaleString('en')} institutions listed, as recorded by each source.</p>
                <BarList
                  rows={management.map((m) => ({
                    label: `${m.label} (${Math.round((m.institutions / Math.max(1, managementTotal)) * 100)}%)`,
                    value: m.institutions,
                    href: m.code ? `/search?country=${iso2}&management=${m.code}` : undefined,
                  }))}
                />
              </div>
            )}
            <div className="flex flex-wrap gap-2">
              <Link href={`/search?country=${iso2}&view=map`} className="btn-accent">
                <MapIcon className="h-4 w-4" aria-hidden /> See all on the map
              </Link>
              <Link href={`/search?country=${iso2}`} className="btn-secondary">
                <List className="h-4 w-4" aria-hidden /> Browse the list
              </Link>
            </div>
          </div>
        </section>
      )}

      {detail.schoolTypes.length > 0 && (
        <section className="card p-6">
          <h2 className="mb-3 section-title">Types of schools and institutions</h2>
          <ul className="grid gap-3 md:grid-cols-2">
            {detail.schoolTypes.map((t) => (
              <li key={`${t.label}-${t.local_name}`} className="rounded-xl border border-line p-4">
                <p className="font-semibold text-navy-900">{t.local_name ?? t.label}</p>
                <p className="text-xs text-brand-700">{t.label}</p>
                {t.description && <p className="mt-1 text-sm text-ink">{t.description}</p>}
                {t.number_of_schools != null && <p className="mt-1 text-xs text-muted">{t.number_of_schools.toLocaleString('en')} institutions</p>}
              </li>
            ))}
          </ul>
        </section>
      )}

      <p className="text-xs text-muted">Sources: national education ministries and statistics offices, World Bank, UNESCO UIS. Figures are being reviewed.</p>
    </div>
  );
}

function Stat({ label, value, sub, href, wide = false }: { label: string; value: string; sub?: string; href?: string; wide?: boolean }) {
  const body = (
    <>
      <p className="text-xs font-medium text-muted">{label}</p>
      <p className="mt-1.5 text-2xl font-semibold tracking-tight text-navy-900">{value}</p>
      {sub && <p className={`mt-0.5 text-xs ${href ? 'font-medium text-brand-700' : 'text-muted'}`}>{sub}</p>}
    </>
  );
  return href ? (
    <Link href={href} className={`card-interactive block p-4 sm:p-5 ${wide ? 'col-span-2 lg:col-span-1' : ''}`}>
      {body}
    </Link>
  ) : (
    <div className="card p-4 sm:p-5">{body}</div>
  );
}
