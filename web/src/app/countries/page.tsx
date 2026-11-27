import { Suspense } from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { connection } from 'next/server';
import { SkeletonBlock } from '@/components/skeletons';
import { getCountryOverviews, getSiteStats } from '@/lib/directory';
import { flag } from '@/lib/flags';

export const metadata: Metadata = {
  title: 'Education systems by country',
  description: 'Compare how school and higher education work across countries: compulsory schooling, spending and institutions.',
};

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export default function CountriesPage() {
  return (
    <main className="mx-auto w-full max-w-6xl space-y-6 px-4 py-8">
      <header>
        <h1 className="text-3xl font-semibold tracking-tight text-sky-950">Education systems by country</h1>
        <p className="text-sky-700">How long children must go to school, how much is spent on education, and how many institutions each country has.</p>
      </header>
      <Suspense fallback={<SkeletonBlock className="h-96" />}>
        <Comparison />
      </Suspense>
    </main>
  );
}

async function Comparison() {
  await connection();
  let countries, stats;
  try {
    [countries, stats] = await Promise.all([getCountryOverviews(), getSiteStats()]);
  } catch (err) {
    console.error(err);
    return <p className="rounded-xl border border-cyan-100 bg-white p-4 text-sky-800">Countries are not available right now.</p>;
  }
  const inst = new Map(stats.countries.map((c) => [c.iso2, c]));
  const maxSpend = Math.max(1, ...countries.map((c) => Number(c.public_spending_pct_gdp ?? 0)));

  return (
    <>
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {countries.map((c) => (
          <li key={c.iso2}>
            <Link
              href={`/countries/${c.iso2.toLowerCase()}`}
              className="group block rounded-2xl border border-cyan-100 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-cyan-300 hover:shadow-md"
            >
              <div className="flex items-center gap-3">
                <span aria-hidden className="text-4xl">
                  {flag(c.iso2)}
                </span>
                <span>
                  <span className="block text-lg font-semibold text-sky-950 group-hover:text-teal-700">{c.name}</span>
                  <span className="block text-xs text-sky-600">{c.region_name ?? c.continent_name}</span>
                </span>
              </div>
              <dl className="mt-4 grid grid-cols-3 gap-2 text-center">
                <Mini label="Compulsory" value={c.compulsory_years != null ? `${c.compulsory_years} yrs` : '—'} />
                <Mini label="Spending" value={c.public_spending_pct_gdp != null ? `${Number(c.public_spending_pct_gdp).toFixed(1)}%` : '—'} />
                <Mini label="Institutions" value={inst.get(c.iso2)?.institutions.toLocaleString('en') ?? '0'} />
              </dl>
            </Link>
          </li>
        ))}
      </ul>

      <section className="overflow-hidden rounded-2xl border border-cyan-100 bg-white shadow-sm">
        <h2 className="border-b border-cyan-100 px-5 py-3 text-lg font-semibold text-sky-950">Side by side</h2>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-sm">
            <thead className="bg-sky-50 text-left text-xs uppercase tracking-wide text-sky-600">
              <tr>
                <th className="px-4 py-2">Country</th>
                <th className="px-4 py-2">Compulsory ages</th>
                <th className="px-4 py-2">School year</th>
                <th className="px-4 py-2">Public spending (% of GDP)</th>
                <th className="px-4 py-2">Private primary pupils</th>
                <th className="px-4 py-2 text-right">Institutions</th>
              </tr>
            </thead>
            <tbody>
              {countries.map((c) => (
                <tr key={c.iso2} className="border-t border-cyan-50">
                  <td className="px-4 py-2 font-medium">
                    <Link href={`/countries/${c.iso2.toLowerCase()}`} className="text-sky-950 hover:text-teal-700">
                      {flag(c.iso2)} {c.name}
                    </Link>
                  </td>
                  <td className="px-4 py-2 text-sky-800">
                    {c.compulsory_start_age != null && c.compulsory_end_age != null ? `${c.compulsory_start_age}–${c.compulsory_end_age}` : '—'}
                    {c.compulsory_years != null && <span className="text-sky-500"> ({c.compulsory_years} yrs)</span>}
                  </td>
                  <td className="px-4 py-2 text-sky-800">
                    {c.academic_year_start_month
                      ? `${MONTHS[c.academic_year_start_month - 1]}${c.academic_year_end_month ? `–${MONTHS[c.academic_year_end_month - 1]}` : ''}`
                      : '—'}
                  </td>
                  <td className="px-4 py-2">
                    {c.public_spending_pct_gdp != null ? (
                      <span className="flex items-center gap-2">
                        <span className="h-2 rounded-full bg-gradient-to-r from-cyan-400 to-teal-500" style={{ width: `${(Number(c.public_spending_pct_gdp) / maxSpend) * 100}px` }} />
                        <span className="text-sky-800">
                          {Number(c.public_spending_pct_gdp).toFixed(1)}% <span className="text-sky-500">({c.public_spending_year})</span>
                        </span>
                      </span>
                    ) : (
                      '—'
                    )}
                  </td>
                  <td className="px-4 py-2 text-sky-800">
                    {c.private_enrollment_pct != null ? (
                      <>
                        {Number(c.private_enrollment_pct).toFixed(1)}% <span className="text-sky-500">({c.private_enrollment_year})</span>
                      </>
                    ) : (
                      '—'
                    )}
                  </td>
                  <td className="px-4 py-2 text-right tabular-nums text-sky-900">{inst.get(c.iso2)?.institutions.toLocaleString('en') ?? 0}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="border-t border-cyan-100 px-5 py-2 text-xs text-sky-600">
          Sources: World Bank, UNESCO Institute for Statistics, national education datasets. “—” = not yet available.
        </p>
      </section>
    </>
  );
}

function Mini({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg bg-sky-50 p-2">
      <dt className="text-[10px] font-semibold uppercase tracking-wide text-sky-600">{label}</dt>
      <dd className="text-sm font-semibold text-sky-950">{value}</dd>
    </div>
  );
}
