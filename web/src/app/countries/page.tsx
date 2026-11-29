import { Suspense } from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { connection } from 'next/server';
import { ArrowRight, GitCompareArrows } from 'lucide-react';
import { SkeletonBlock } from '@/components/skeletons';
import { getCountryOverviews, getSiteStats } from '@/lib/directory';
import { flag } from '@/lib/flags';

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

  return (
    <>
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {sorted.map((c) => {
          const s = inst.get(c.iso2);
          return (
            <li key={c.iso2}>
              <Link href={`/countries/${c.iso2.toLowerCase()}`} className="card-interactive group flex h-full flex-col p-5">
                <div className="flex items-center gap-3">
                  <span aria-hidden className="text-4xl leading-none">
                    {flag(c.iso2)}
                  </span>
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
      <dd className={`mt-0.5 text-sm font-semibold ${value ? 'text-ink' : 'text-slate-400'}`}>{value ?? '–'}</dd>
    </div>
  );
}
