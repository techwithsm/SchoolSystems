import { Suspense } from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { connection } from 'next/server';
import { SkeletonBlock } from '@/components/skeletons';
import { getSiteStats, getSourceMix } from '@/lib/directory';
import { INDICATORS } from '@/lib/indicators';
import { COMPLETENESS_RULES, SOURCE_KIND_LABEL, VERIFICATION_LEVELS, shortDate, type VerificationLevel } from '@/lib/provenance';

export const metadata: Metadata = {
  title: 'Data & methodology',
  description: 'Where the institution and country data comes from, how it is checked, what each verification level means and how to report a correction.',
};

const SOURCES = [
  { name: 'AISHE Higher Education Institutions Directory', who: 'Ministry of Education, India', kind: 'official', covers: 'Indian universities and colleges with their AISHE codes' },
  { name: 'IPEDS', who: 'National Center for Education Statistics (NCES), United States', kind: 'official', covers: 'US colleges and universities' },
  { name: 'Catálogo de centros de trabajo', who: 'Secretaría de Educación Pública (SEP), Mexico', kind: 'official', covers: 'Mexican higher-education institutions' },
  { name: 'Wikidata', who: 'Wikimedia Foundation, community maintained (CC0)', kind: 'open', covers: 'Canada, Nigeria, Egypt, Europe, Africa, and gaps elsewhere' },
  { name: 'World Bank Indicators', who: 'World Bank (from UNESCO UIS)', kind: 'international', covers: 'Education spending, private enrolment, literacy' },
  { name: 'UIS Data API', who: 'UNESCO Institute for Statistics', kind: 'international', covers: 'Duration and starting age of compulsory education' },
  { name: 'Institution websites', who: 'Each institution', kind: 'institution', covers: 'Phone, email and (India) postal address where our sources have none' },
] as const;

export default function MethodologyPage() {
  return (
    <main className="mx-auto w-full max-w-4xl px-4 py-8 sm:py-12">
      <header>
        <p className="eyebrow">Data & Methodology</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-navy-900 sm:text-4xl">Where our data comes from, and how far to trust it</h1>
        <p className="mt-3 text-muted">
          Every institution and every figure in this directory comes from a named source. We show where each record came from, how it has been checked, and what
          is missing, and we never fill gaps with guesses.
        </p>
        <nav aria-label="On this page" className="mt-6 flex flex-wrap gap-2 text-sm">
          {[
            ['sources', 'Sources'],
            ['coverage', 'Coverage'],
            ['verification', 'Verification levels'],
            ['checks', 'Automatic checks'],
            ['completeness', 'Completeness'],
            ['indicators', 'Country indicators'],
            ['corrections', 'Corrections'],
          ].map(([id, label]) => (
            <a key={id} href={`#${id}`} className="chip py-1.5 hover:bg-subtle">
              {label}
            </a>
          ))}
        </nav>
      </header>

      <div className="mt-10 space-y-12 text-[15px] leading-relaxed text-ink">
        <Section id="sources" title="Sources">
          <p>We load data from these sources. Each record links to the dataset it came from, with the date we retrieved it.</p>
          <div className="mt-4 overflow-x-auto rounded-lg border border-line">
            <table className="w-full min-w-[560px] text-sm">
              <thead className="bg-subtle text-left text-xs font-semibold text-muted">
                <tr>
                  <th className="px-4 py-2.5">Source</th>
                  <th className="px-4 py-2.5">Type</th>
                  <th className="px-4 py-2.5">Used for</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line bg-white">
                {SOURCES.map((s) => (
                  <tr key={s.name}>
                    <td className="px-4 py-3">
                      <span className="font-medium text-navy-900">{s.name}</span>
                      <span className="block text-xs text-muted">{s.who}</span>
                    </td>
                    <td className="px-4 py-3 text-muted">{SOURCE_KIND_LABEL[s.kind].label}</td>
                    <td className="px-4 py-3 text-muted">{s.covers}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Section>

        <Section id="coverage" title="Coverage">
          <Suspense fallback={<SkeletonBlock className="h-24" />}>
            <Coverage />
          </Suspense>
        </Section>

        <Section id="verification" title="Verification levels">
          <p>Each institution has exactly one level, worked out from facts we store. The level is shown on its profile.</p>
          <dl className="mt-4 divide-y divide-line rounded-lg border border-line bg-white">
            {(Object.keys(VERIFICATION_LEVELS) as VerificationLevel[]).map((k) => (
              <div key={k} className="grid gap-1 px-4 py-3 sm:grid-cols-[200px_1fr]">
                <dt className="font-semibold text-navy-900">{VERIFICATION_LEVELS[k].label}</dt>
                <dd className="text-muted">{VERIFICATION_LEVELS[k].definition}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-3 text-sm text-muted">
            A record moves to “Officially verified” only when a reviewer has confirmed it. Importing data never marks a record as verified, and changed records go back
            to “not yet reviewed”.
          </p>
        </Section>

        <Section id="checks" title="Automatic checks">
          <ul className="list-disc space-y-2 pl-5">
            <li>
              <strong>Websites</strong> are visited at least every 30 days. A website is shown only if it loads and the page names the institution. Parked domains,
              error pages and other organisations’ sites are hidden.
            </li>
            <li>
              <strong>Phone numbers</strong> are validated for the country and written in international format. <strong>Emails</strong> are kept only if they are
              institutional (the institution’s own domain, or a role address such as admissions@).
            </li>
            <li>
              <strong>Contact details and (India) postal addresses</strong> are read from the institution’s own website only where our source has none, respecting
              robots.txt. They are labelled “From the institution’s website”.
            </li>
            <li>
              <strong>Map locations</strong> come from the source only. We never place an institution at a city or country centre and present it as its location.
            </li>
            <li>
              <strong>Possible duplicates</strong> (same name in the same state, or the same website) are listed for review. Records are never merged automatically.
            </li>
            <li>
              <strong>Country indicators</strong> keep the year each value was observed. When a source repeats an old value in later years, we keep the original
              year.
            </li>
          </ul>
        </Section>

        <Section id="completeness" title="Profile completeness">
          <p>The completeness score on each profile weighs core facts more than optional ones, so a few extras never make a thin profile look complete:</p>
          <ul className="mt-3 grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
            {COMPLETENESS_RULES.map((r) => (
              <li key={r.key} className="flex justify-between border-b border-line py-1.5">
                <span>{r.label}</span>
                <span className="text-muted">weight {r.weight}</span>
              </li>
            ))}
          </ul>
        </Section>

        <Section id="indicators" title="Country indicators">
          <p>Indicators are compared only when they measure the same thing. Each one is shown with its year; when years differ we say so.</p>
          <dl className="mt-4 space-y-4">
            {INDICATORS.map((i) => (
              <div key={i.key} className="rounded-lg border border-line bg-white p-4">
                <dt className="font-semibold text-navy-900">
                  {i.label} <span className="font-normal text-muted">({i.unit})</span>
                </dt>
                <dd className="mt-1 text-muted">{i.definition}</dd>
                <dd className="mt-1 text-sm">
                  <a href={i.sourceUrl} target="_blank" rel="noopener noreferrer" className="link">
                    {i.source}
                  </a>
                </dd>
              </div>
            ))}
          </dl>
          <p className="mt-3 text-sm text-muted">“Years of compulsory education” is the legal obligation, not the total length of schooling, so countries are compared on the same definition.</p>
        </Section>

        <Section id="corrections" title="Corrections">
          <ol className="list-decimal space-y-2 pl-5">
            <li>Use “Suggest a correction” on any institution profile. No account is needed.</li>
            <li>The suggestion is validated and goes into a review queue. Nothing on the site changes yet.</li>
            <li>A reviewer checks the evidence and accepts or rejects it.</li>
            <li>If accepted, the reviewer updates the record. Every suggestion is kept with its outcome (applied or rejected) and the date.</li>
          </ol>
          <p className="mt-3 text-sm text-muted">
            Source datasets are re-imported by an administrator when the publisher releases an update. Website and contact checks run every night.
          </p>
        </Section>

        <p className="border-t border-line pt-6 text-sm text-muted">
          Questions about the data? Start with any <Link href="/search" className="link">institution profile</Link>: its “Data & sources” panel shows exactly where
          that record came from.
        </p>
      </div>
    </main>
  );
}

function Section({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="scroll-mt-24">
      <h2 id={`${id}-title`} className="section-title mb-3 text-xl">
        {title}
      </h2>
      {children}
    </section>
  );
}

async function Coverage() {
  await connection();
  const [stats, mix] = await Promise.all([getSiteStats().catch(() => null), getSourceMix()]);
  if (!stats) return <p className="text-muted">Coverage figures are not available right now.</p>;
  const fmt = (n: number) => n.toLocaleString('en');
  return (
    <>
      <p>
        The directory lists <strong>{fmt(stats.institutions)}</strong> institutions in <strong>{stats.countries.length}</strong> countries. Coverage differs by
        country: some come from a complete official register, others from community data that is still incomplete. Counts are records in this directory, not
        official national totals.
      </p>
      {mix && (
        <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            ['From official registers', mix.official],
            ['From open community data', mix.open + mix.institution],
            ['Reviewed by our team', mix.reviewed],
            ['Last updated', null],
          ].map(([label, n]) => (
            <div key={String(label)} className="rounded-lg border border-line bg-white p-3">
              <dt className="text-xs text-muted">{label}</dt>
              <dd className="mt-1 text-lg font-semibold text-navy-900">{n === null ? (shortDate(mix.lastUpdated) ?? '–') : fmt(Number(n))}</dd>
            </div>
          ))}
        </dl>
      )}
    </>
  );
}
