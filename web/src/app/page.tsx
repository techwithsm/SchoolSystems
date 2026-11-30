import { Suspense } from 'react';
import Link from 'next/link';
import { connection } from 'next/server';
import {
  ArrowRight,
  BookOpen,
  Briefcase,
  Building2,
  Cog,
  GraduationCap,
  Globe2,
  Landmark,
  Lightbulb,
  Map as MapIcon,
  PencilLine,
  ShieldCheck,
  Pill,
  School,
  Stethoscope,
} from 'lucide-react';
import { CountUp } from '@/components/count-up';
import { NearMeButton } from '@/components/near-me-button';
import { RecentlyViewed } from '@/components/recently-viewed';
import { SkeletonBlock } from '@/components/skeletons';
import { SuggestBox } from '@/components/suggest-box';
import { getCountryOverviews, getSiteStats, getSourceMix, type CountryOverview, type SiteStats } from '@/lib/directory';
import { CountryMark } from '@/components/country-mark';

const EXPLORE = [
  { icon: Landmark, label: 'Universities', href: '/search?type=higher_ed_university' },
  { icon: GraduationCap, label: 'Colleges', href: '/search?type=higher_ed_college' },
  { icon: Building2, label: 'Government', href: '/search?management=government' },
  { icon: Briefcase, label: 'Private', href: '/search?management=private' },
  { icon: Cog, label: 'Engineering', href: '/search?q=engineering' },
  { icon: Stethoscope, label: 'Medical', href: '/search?q=medical' },
  { icon: Pill, label: 'Pharmacy', href: '/search?q=pharmacy' },
  { icon: School, label: 'Teacher training', href: '/search?q=education' },
];

/** Example searches: each is a set of real filters (no free-text interpretation). */
const EXAMPLES = [
  { label: 'Engineering colleges in Pune', href: '/search?q=engineering&country=IN&place=Pune' },
  { label: 'Government medical colleges in Maharashtra', href: '/search?q=medical&country=IN&state=IN-MH&management=government' },
  { label: 'Universities in Canada', href: '/search?country=CA&type=higher_ed_university' },
  { label: 'Universities in New York State', href: '/search?country=US&state=US-NY&type=higher_ed_university' },
  { label: 'Universities founded before 1900', href: '/search?type=higher_ed_university&to=1899&sort=oldest' },
];

const PATHS = [
  {
    icon: MapIcon,
    title: 'Discover on the map',
    text: 'Search and filter institutions side by side with an interactive map.',
    href: '/search',
    cta: 'Open Discover',
  },
  {
    icon: Globe2,
    title: 'Explore countries',
    text: 'See how many institutions each country has, by state and type.',
    href: '/countries',
    cta: 'Browse countries',
  },
  {
    icon: BookOpen,
    title: 'Understand education systems',
    text: 'Compulsory schooling, school year and spending, compared across countries.',
    href: '/education-systems',
    cta: 'Compare systems',
  },
];

export default function Home() {
  return (
    <main>
      {/* Hero */}
      <section className="relative overflow-hidden bg-navy-950 text-white">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 opacity-[0.07] [background-image:linear-gradient(white_1px,transparent_1px),linear-gradient(90deg,white_1px,transparent_1px)] [background-size:48px_48px]"
        />
        <div aria-hidden className="pointer-events-none absolute -right-40 -top-40 h-[520px] w-[520px] rounded-full bg-brand-600/20 blur-3xl" />
        <div className="relative mx-auto max-w-6xl px-4 pb-24 pt-14 sm:pt-20">
          <p className="text-sm font-medium text-brand-500">Explore education. Discover institutions. Understand the world.</p>
          <h1 className="mt-3 max-w-3xl text-balance text-4xl font-semibold tracking-tight sm:text-5xl">
            Discover colleges and universities, country by country
          </h1>
          <p className="mt-4 max-w-2xl text-lg text-white/70">
            Search institutions on a map, explore countries and compare education systems, with every record traced to its source. Free, no sign-up.
          </p>
          <div className="mt-8 max-w-2xl">
            <SuggestBox size="lg" />
          </div>
          <div className="mt-4 max-w-3xl">
            <p className="sr-only">Example searches</p>
            <ul className="flex flex-wrap gap-2" aria-label="Example searches">
              {EXAMPLES.map((e) => (
                <li key={e.label}>
                  <Link href={e.href} className="inline-flex rounded-full bg-white/10 px-3 py-1 text-sm text-white/85 transition hover:bg-white/20 hover:text-white">
                    {e.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
          <div className="mt-6 flex flex-wrap gap-2">
            <NearMeButton
              label="Institutions near me"
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 px-3 py-2 text-sm font-medium text-white/90 transition hover:bg-white/10 disabled:opacity-70"
            />
            <Link
              href="/search?view=map"
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 px-3 py-2 text-sm font-medium text-white/90 transition hover:bg-white/10"
            >
              <MapIcon className="h-4 w-4 text-brand-500" aria-hidden /> Explore the map
            </Link>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-6xl space-y-16 px-4 pb-16">
        <Suspense fallback={<SkeletonBlock className="-mt-12 h-28" />}>
          <Stats />
        </Suspense>

        {/* Main journeys */}
        <section aria-labelledby="start-title">
          <h2 id="start-title" className="section-title text-2xl">
            Start exploring
          </h2>
          <ul className="mt-5 grid gap-4 md:grid-cols-3">
            {PATHS.map((p) => (
              <li key={p.title}>
                <Link href={p.href} className="card-interactive group flex h-full flex-col p-6">
                  <span className="grid h-10 w-10 place-items-center rounded-lg bg-brand-50 text-brand-700">
                    <p.icon className="h-5 w-5" aria-hidden />
                  </span>
                  <span className="mt-4 text-lg font-semibold text-navy-900">{p.title}</span>
                  <span className="mt-1 flex-1 text-sm leading-relaxed text-muted">{p.text}</span>
                  <span className="mt-4 inline-flex items-center gap-1 text-sm font-medium text-brand-700">
                    {p.cta} <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" aria-hidden />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        {/* Explore by type */}
        <section aria-labelledby="type-title">
          <h2 id="type-title" className="section-title text-2xl">
            Browse by type
          </h2>
          <ul className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {EXPLORE.map((e) => (
              <li key={e.label}>
                <Link href={e.href} className="card-interactive flex items-center gap-3 p-4">
                  <e.icon className="h-5 w-5 shrink-0 text-brand-600" aria-hidden />
                  <span className="font-medium text-ink">{e.label}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <Suspense fallback={<SkeletonBlock className="h-64" />}>
          <Countries />
        </Suspense>

        <Suspense fallback={null}>
          <Trust />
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
    { value: s.institutions, label: 'Institutions', help: 'Colleges and universities listed' },
    { value: s.universities, label: 'Universities', help: 'Classified as a university by the source' },
    { value: s.colleges, label: 'Colleges & institutes', help: 'All other higher-education institutions' },
    { value: s.countries.length, label: 'Countries covered', help: 'Coverage varies by country' },
  ];
  return (
    <section aria-label="Directory in numbers" className="card relative -mt-12 grid grid-cols-2 divide-line sm:grid-cols-4 sm:divide-x">
      {items.map((i) => (
        <div key={i.label} className="p-5 sm:p-6">
          <p className="text-3xl font-semibold tracking-tight text-navy-900">
            <CountUp value={i.value} />
          </p>
          <p className="mt-1 text-sm font-medium text-ink">{i.label}</p>
          <p className="text-xs text-muted">{i.help}</p>
        </div>
      ))}
    </section>
  );
}

/** Where the data comes from: real figures, linked to the methodology. */
async function Trust() {
  await connection();
  const mix = await getSourceMix();
  if (!mix) return null;
  const total = mix.official + mix.international + mix.institution + mix.open + mix.none;
  const pct = (n: number) => (total ? Math.round((n / total) * 100) : 0);
  const points = [
    {
      icon: Landmark,
      title: `${pct(mix.official)}% from official registers`,
      text: `${mix.official.toLocaleString('en')} records come from government registers such as India’s AISHE, the US IPEDS and Mexico’s SEP.`,
    },
    {
      icon: Globe2,
      title: `${pct(mix.open + mix.institution)}% from open community data`,
      text: 'Other countries come from Wikidata, labelled as community sourced on every profile.',
    },
    {
      icon: ShieldCheck,
      title: 'Checked every night',
      text: 'Websites must load and name the institution; phone numbers and emails are validated. Nothing is guessed.',
    },
    {
      icon: PencilLine,
      title: 'Corrections are reviewed',
      text: `Anyone can suggest a correction; a person reviews it before anything changes. ${mix.reviewed.toLocaleString('en')} records reviewed by our team so far.`,
    },
  ];
  return (
    <section aria-labelledby="trust-title">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h2 id="trust-title" className="section-title text-2xl">
          Data you can trace
        </h2>
        <Link href="/methodology" className="link inline-flex items-center gap-1 text-sm">
          Data & methodology <ArrowRight className="h-4 w-4" aria-hidden />
        </Link>
      </div>
      <ul className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {points.map((p) => (
          <li key={p.title} className="border-l-2 border-brand-600 pl-4">
            <p.icon className="h-5 w-5 text-brand-600" aria-hidden />
            <p className="mt-2 font-semibold text-navy-900">{p.title}</p>
            <p className="mt-1 text-sm leading-relaxed text-muted">{p.text}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

async function Countries() {
  const s = await loadStats();
  if (!s?.countries.length) return null;
  return (
    <section aria-labelledby="countries-title">
      <div className="flex items-end justify-between gap-3">
        <h2 id="countries-title" className="section-title text-2xl">
          Browse by country
        </h2>
        <Link href="/countries" className="link inline-flex items-center gap-1 text-sm">
          All {s.countries.length} countries <ArrowRight className="h-4 w-4" aria-hidden />
        </Link>
      </div>
      <ul className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {s.countries.slice(0, 9).map((c) => (
          <li key={c.iso2}>
            <Link href={`/countries/${c.iso2.toLowerCase()}`} className="card-interactive group flex items-center gap-4 p-5">
              <CountryMark iso2={c.iso2} />
              <span className="min-w-0">
                <span className="block font-semibold text-navy-900">{c.name}</span>
                <span className="block text-sm text-muted">
                  {c.institutions.toLocaleString('en')} institutions · {c.universities.toLocaleString('en')} universities
                </span>
              </span>
              <ArrowRight className="ml-auto h-4 w-4 shrink-0 text-muted transition group-hover:translate-x-0.5 group-hover:text-brand-600" aria-hidden />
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
    <section aria-labelledby="facts-title" className="rounded-2xl bg-brand-50 p-6 sm:p-8">
      <h2 id="facts-title" className="section-title flex items-center gap-2 text-2xl">
        <Lightbulb className="h-6 w-6 text-brand-600" aria-hidden /> Did you know?
      </h2>
      <ul className="mt-5 grid gap-3 sm:grid-cols-2">
        {facts.map((f) => (
          <li key={f} className="rounded-xl bg-white p-4 text-ink shadow-[var(--shadow-card)]">
            {f}
          </li>
        ))}
      </ul>
      <p className="mt-4 text-xs text-muted">Computed from World Bank, UNESCO UIS and official education datasets.</p>
    </section>
  );
}
