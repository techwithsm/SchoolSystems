import { Suspense } from 'react';
import Link from 'next/link';
import { connection } from 'next/server';
import { CountUp } from '@/components/count-up';
import { NearMeButton } from '@/components/near-me-button';
import { RecentlyViewed } from '@/components/recently-viewed';
import { SkeletonBlock } from '@/components/skeletons';
import { SuggestBox } from '@/components/suggest-box';
import { getCountryOverviews, getSiteStats, type CountryOverview, type SiteStats } from '@/lib/directory';
import { flag } from '@/lib/flags';

const EXPLORE = [
  { icon: '🏛️', label: 'Universities', href: '/search?type=higher_ed_university' },
  { icon: '🎓', label: 'Colleges', href: '/search?type=higher_ed_college' },
  { icon: '🏢', label: 'Government', href: '/search?management=government' },
  { icon: '💼', label: 'Private', href: '/search?management=private' },
  { icon: '⚙️', label: 'Engineering', href: '/search?q=engineering' },
  { icon: '🩺', label: 'Medical', href: '/search?q=medical' },
  { icon: '💊', label: 'Pharmacy', href: '/search?q=pharmacy' },
  { icon: '📚', label: 'Teacher training', href: '/search?q=education' },
];

export default function Home() {
  return (
    <main>
      {/* Hero */}
      <section className="relative overflow-hidden bg-gradient-to-br from-sky-500 via-cyan-500 to-teal-500 text-white">
        <div aria-hidden className="pointer-events-none absolute -right-24 -top-24 h-96 w-96 rounded-full bg-white/10 blur-2xl" />
        <div aria-hidden className="pointer-events-none absolute -bottom-32 -left-16 h-96 w-96 rounded-full bg-teal-300/20 blur-2xl" />
        <div className="relative mx-auto max-w-5xl px-4 pb-16 pt-14 text-center sm:pt-20">
          <p className="mb-3 inline-block rounded-full bg-white/15 px-3 py-1 text-sm font-medium backdrop-blur">
            Free · No sign-up · Official and open data
          </p>
          <h1 className="text-balance text-4xl font-bold tracking-tight sm:text-5xl">Find the right school, college or university</h1>
          <p className="mx-auto mt-3 max-w-2xl text-lg text-white/90">
            Explore institutions across countries: addresses, contacts, maps and how each education system works.
          </p>
          <div className="mx-auto mt-8 max-w-2xl text-left">
            <SuggestBox size="lg" />
          </div>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            <NearMeButton
              label="📍 Show institutions near me"
              className="rounded-full bg-white/20 px-4 py-2 text-sm font-semibold text-white backdrop-blur hover:bg-white/30 disabled:opacity-70"
            />
            <Link href="/search?view=map" className="rounded-full bg-white/20 px-4 py-2 text-sm font-semibold backdrop-blur hover:bg-white/30">
              🗺️ Explore the map
            </Link>
            <Link href="/countries" className="rounded-full bg-white/20 px-4 py-2 text-sm font-semibold backdrop-blur hover:bg-white/30">
              🌍 Compare countries
            </Link>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-6xl space-y-14 px-4 py-12">
        <Suspense fallback={<SkeletonBlock className="h-28" />}>
          <Stats />
        </Suspense>

        {/* Explore by type */}
        <section className="space-y-4">
          <h2 className="text-2xl font-semibold text-sky-950">Explore by type</h2>
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {EXPLORE.map((e) => (
              <li key={e.label}>
                <Link
                  href={e.href}
                  className="flex items-center gap-3 rounded-2xl border border-cyan-100 bg-white p-4 shadow-sm transition hover:-translate-y-0.5 hover:border-cyan-300 hover:shadow-md"
                >
                  <span aria-hidden className="grid h-11 w-11 place-items-center rounded-xl bg-gradient-to-br from-sky-100 to-teal-100 text-2xl">
                    {e.icon}
                  </span>
                  <span className="font-semibold text-sky-950">{e.label}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <Suspense fallback={<SkeletonBlock className="h-64" />}>
          <Countries />
        </Suspense>

        <RecentlyViewed title="Continue where you left off" />

        <Suspense fallback={null}>
          <Facts />
        </Suspense>
      </div>
    </main>
  );
}

async function loadStats(): Promise<SiteStats | null> {
  await connection();
  try {
    return await getSiteStats();
  } catch (err) {
    console.error(err);
    return null;
  }
}

async function Stats() {
  const s = await loadStats();
  if (!s) return null;
  const items = [
    { value: s.institutions, label: 'Institutions' },
    { value: s.universities, label: 'Universities' },
    { value: s.colleges, label: 'Colleges & institutes' },
    { value: s.countries.length, label: 'Countries' },
  ];
  return (
    <section aria-label="Directory in numbers" className="-mt-20 grid grid-cols-2 gap-3 sm:grid-cols-4">
      {items.map((i) => (
        <div key={i.label} className="rounded-2xl border border-cyan-100 bg-white p-5 text-center shadow-md">
          <p className="bg-gradient-to-r from-cyan-600 to-teal-600 bg-clip-text text-3xl font-bold text-transparent">
            <CountUp value={i.value} />
          </p>
          <p className="mt-1 text-sm font-medium text-sky-700">{i.label}</p>
        </div>
      ))}
    </section>
  );
}

async function Countries() {
  const s = await loadStats();
  if (!s?.countries.length) return null;
  return (
    <section className="space-y-4">
      <div className="flex items-end justify-between gap-3">
        <h2 className="text-2xl font-semibold text-sky-950">Browse by country</h2>
        <Link href="/countries" className="text-sm font-medium text-teal-700 hover:underline">
          Education systems →
        </Link>
      </div>
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {s.countries.map((c) => (
          <li key={c.iso2}>
            <Link
              href={`/countries/${c.iso2.toLowerCase()}`}
              className="group flex items-center gap-4 rounded-2xl border border-cyan-100 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-cyan-300 hover:shadow-md"
            >
              <span aria-hidden className="text-5xl leading-none">
                {flag(c.iso2)}
              </span>
              <span className="min-w-0">
                <span className="block text-lg font-semibold text-sky-950 group-hover:text-teal-700">{c.name}</span>
                <span className="block text-sm text-sky-700">
                  {c.institutions.toLocaleString('en')} institutions · {c.universities.toLocaleString('en')} universities
                </span>
                <span className="block text-xs text-sky-500">{c.states} states / regions</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** "Did you know?": facts computed from the data, never invented. */
async function Facts() {
  await connection();
  let stats: SiteStats | null = null;
  let countries: CountryOverview[] = [];
  try {
    [stats, countries] = await Promise.all([getSiteStats(), getCountryOverviews()]);
  } catch {
    return null;
  }
  const facts: string[] = [];
  const top = stats.countries[0];
  if (top) facts.push(`${top.name} has the most institutions in the directory: ${top.institutions.toLocaleString('en')}.`);
  const longest = [...countries].filter((c) => c.compulsory_years != null).sort((a, b) => b.compulsory_years! - a.compulsory_years!)[0];
  if (longest) facts.push(`Compulsory education lasts ${longest.compulsory_years} years in ${longest.name}.`);
  const spend = [...countries].filter((c) => c.public_spending_pct_gdp != null).sort((a, b) => b.public_spending_pct_gdp! - a.public_spending_pct_gdp!)[0];
  if (spend) facts.push(`${spend.name} spends ${Number(spend.public_spending_pct_gdp).toFixed(1)}% of its GDP on education (${spend.public_spending_year}).`);
  const priv = [...countries].filter((c) => c.private_enrollment_pct != null).sort((a, b) => b.private_enrollment_pct! - a.private_enrollment_pct!)[0];
  if (priv) facts.push(`In ${priv.name}, ${Number(priv.private_enrollment_pct).toFixed(0)}% of primary pupils attend private schools (${priv.private_enrollment_year}).`);
  if (!facts.length) return null;

  return (
    <section className="rounded-3xl bg-gradient-to-br from-sky-100 via-cyan-50 to-teal-100 p-6 sm:p-8">
      <h2 className="text-2xl font-semibold text-sky-950">💡 Did you know?</h2>
      <ul className="mt-4 grid gap-3 sm:grid-cols-2">
        {facts.map((f) => (
          <li key={f} className="rounded-2xl bg-white/80 p-4 text-sky-900 shadow-sm">
            {f}
          </li>
        ))}
      </ul>
      <p className="mt-3 text-xs text-sky-600">Sources: World Bank, UNESCO UIS and official education datasets.</p>
    </section>
  );
}
