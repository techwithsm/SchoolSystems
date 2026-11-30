import { Suspense } from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { connection } from 'next/server';
import { ArrowRight, GitCompareArrows } from 'lucide-react';
import { SkeletonBlock } from '@/components/skeletons';
import { getCountryOverviews, getSiteStats } from '@/lib/directory';
import { CountryMark } from '@/components/country-mark';

export const metadata: Metadata = {
  title: 'Explore countries',
  description: 'Browse the countries in the directory: institutions by country, compulsory schooling and public spending on education.',
};

export default function CountriesPage() {
  return (
    <main className="mx-auto w-full max-w-6xl space-y-8 px-4 py-8 sm:py-10">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="max-w-2xl">
          <p className="eyebrow">Explore Countries</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-navy-900 sm:text-4xl">Countries in the directory</h1>
          <p className="mt-3 text-muted">Institutions, compulsory schooling and education spending for each country we cover.</p>
        </div>
        <Link href="/education-systems" className="btn-secondary shrink-0">
          <GitCompareArrows className="h-4 w-4" aria-hidden /> Compare education systems
        </Link>
      </header>
      <Suspense fallback={<SkeletonBlock className="h-96" />}>
        <Grid />
      </Suspense>
    </main>
  );
}

async function Grid() {
  await connection();
  let countries, stats;
  try {
    [countries, stats] = await Promise.all([getCountryOverviews(), getSiteStats()]);
  } catch (err) {
    console.error(err);
    return <p className="card p-4 text-ink">Countries are not available right now.</p>;
  }
  const inst = new Map(stats.countries.map((c) => [c.iso2, c]));
  const sorted = [...countries].sort((a, b) => (inst.get(b.iso2)?.institutions ?? 0) - (inst.get(a.iso2)?.institutions ?? 0));

  // Continents, largest first; countries by number of institutions.
  const groups = new Map<string, typeof sorted>();
  for (const c of sorted) groups.set(c.continent_name, [...(groups.get(c.continent_name) ?? []), c]);
  const continents = [...groups.entries()].sort(
    (a, b) => b[1].reduce((n, c) => n + (inst.get(c.iso2)?.institutions ?? 0), 0) - a[1].reduce((n, c) => n + (inst.get(c.iso2)?.institutions ?? 0), 0),
  );
  const slug = (s: string) => s.toLowerCase().replace(/[^a-z]+/g, '-');

  return (
    <>
      {continents.length > 1 && (
        <nav aria-label="Continents" className="flex flex-wrap gap-2">
          {continents.map(([name, list]) => (
            <a key={name} href={`#${slug(name)}`} className="chip py-1.5 hover:bg-subtle">
              {name} <span className="text-muted">{list.length}</span>
            </a>
          ))}
        </nav>
      )}
      {continents.map(([continent, list]) => (
        <section key={continent} id={slug(continent)} aria-labelledby={`${slug(continent)}-title`} className="scroll-mt-24 space-y-4">
          <h2 id={`${slug(continent)}-title`} className="section-title text-xl">
            {continent} <span className="text-base font-normal text-muted">· {list.length} {list.length === 1 ? 'country' : 'countries'}</span>
          </h2>
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {list.map((c) => {
              const s = inst.get(c.iso2);
              return (
                <li key={c.iso2}>
                  <Link href={`/countries/${c.iso2.toLowerCase()}`} className="card-interactive group flex h-full flex-col p-5">
                    <div className="flex items-center gap-3">
                      <CountryMark iso2={c.iso2} />
                      <span className="min-w-0">
                        <span className="block text-lg font-semibold text-navy-900">{c.name}</span>
                        <span className="block text-xs text-muted">{c.region_name ?? c.continent_name}</span>
                      </span>
                      <ArrowRight className="ml-auto h-4 w-4 shrink-0 text-muted transition group-hover:translate-x-0.5 group-hover:text-brand-600" aria-hidden />
                    </div>
                    <dl className="mt-5 grid grid-cols-3 gap-px overflow-hidden rounded-lg border border-line bg-line text-center">
                      <Mini label="Institutions" value={s ? s.institutions.toLocaleString('en') : '0'} />
                      <Mini label="Compulsory" value={c.compulsory_years != null ? `${c.compulsory_years} yrs` : null} />
                      <Mini label="Spending" value={c.public_spending_pct_gdp != null ? `${Number(c.public_spending_pct_gdp).toFixed(1)}%` : null} />
                    </dl>
                    {s && (
                      <p className="mt-3 text-xs text-muted">
                        {s.universities.toLocaleString('en')} universities · {s.states} states / regions
                      </p>
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
      <p className="text-xs text-muted">
        Spending is public expenditure on education as a share of GDP (World Bank). “–” means the figure is not yet available.
      </p>
    </>
  );
}

function Mini({ label, value }: { label: string; value: string | null }) {
  return (
    <div className="bg-white px-2 py-2.5">
      <dt className="text-[11px] font-medium text-muted">{label}</dt>
      <dd className={`mt-0.5 text-sm font-semibold ${value ? 'text-ink' : 'text-muted'}`}>{value ?? '–'}</dd>
    </div>
  );
}
