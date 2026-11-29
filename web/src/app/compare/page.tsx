import { Suspense } from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { connection } from 'next/server';
import { GitCompareArrows } from 'lucide-react';
import { InstitutionLogo } from '@/components/institution-logo';
import { SkeletonBlock } from '@/components/skeletons';
import { typeStyle } from '@/components/type-style';
import { getInstitutionsByIds, type InstitutionRow } from '@/lib/directory';
import { institutionHref } from '@/lib/text';

export const metadata: Metadata = {
  title: 'Compare institutions',
  description: 'Compare schools, colleges and universities side by side.',
};

export default function ComparePage({ searchParams }: PageProps<'/compare'>) {
  return (
    <main className="mx-auto w-full max-w-6xl space-y-6 px-4 py-8">
      <header>
        <h1 className="text-3xl font-semibold tracking-tight text-navy-900">Compare institutions</h1>
        <p className="mt-2 text-muted">
          Up to 3 side by side. Save institutions with the bookmark button, then compare them from your{' '}
          <Link href="/shortlist" className="link">
            shortlist
          </Link>
          .
        </p>
      </header>
      <Suspense fallback={<SkeletonBlock className="h-96" />}>
        <Table searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

const ROWS: { label: string; get: (r: InstitutionRow) => React.ReactNode }[] = [
  { label: 'Type', get: (r) => r.local_type ?? r.school_type_label },
  { label: 'Management', get: (r) => r.management_label },
  { label: 'Established', get: (r) => r.year_established },
  { label: 'City / district', get: (r) => r.city ?? r.district },
  { label: 'State / region', get: (r) => r.subdivision_name },
  { label: 'Country', get: (r) => r.country_name },
  { label: 'Affiliated to', get: (r) => r.affiliated_to_name },
  { label: 'Phone', get: (r) => (r.phone ? <a href={`tel:${r.phone.replace(/[^+0-9]/g, '')}`} className="text-brand-700 underline">{r.phone}</a> : null) },
  { label: 'Email', get: (r) => (r.email ? <a href={`mailto:${r.email}`} className="break-all text-brand-700 underline">{r.email}</a> : null) },
  {
    label: 'Website',
    get: (r) =>
      r.website ? (
        <a href={r.website} target="_blank" rel="noopener noreferrer nofollow" className="break-all text-brand-700 underline">
          {r.website.replace(/^https?:\/\//, '').replace(/\/$/, '')}
        </a>
      ) : null,
  },
];

async function Table({ searchParams }: { searchParams: PageProps<'/compare'>['searchParams'] }) {
  const sp = await searchParams;
  await connection();
  const raw = Array.isArray(sp.ids) ? sp.ids.join(',') : (sp.ids ?? '');
  const items = (await getInstitutionsByIds(raw.split(','))).slice(0, 3);
  if (items.length < 2) {
    return (
      <div className="card flex flex-col items-center px-6 py-12 text-center">
        <span className="grid h-12 w-12 place-items-center rounded-full bg-brand-50 text-brand-700">
          <GitCompareArrows className="h-6 w-6" aria-hidden />
        </span>
        <h2 className="mt-4 text-lg font-semibold text-navy-900">Pick two or three institutions to compare</h2>
        <ol className="mt-4 space-y-2 text-left text-sm text-muted">
          <li className="flex gap-2">
            <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-subtle text-xs font-semibold text-ink">1</span>
            Find institutions in Discover and save them with the bookmark button.
          </li>
          <li className="flex gap-2">
            <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-subtle text-xs font-semibold text-ink">2</span>
            Open My Shortlist, tick the ones you want and choose Compare.
          </li>
        </ol>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <Link href="/search" className="btn-primary">
            Go to Discover
          </Link>
          <Link href="/shortlist" className="btn-secondary">
            My Shortlist
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto card">
      <table className="w-full min-w-[640px] table-fixed text-sm">
        <thead>
          <tr>
            <th className="w-40 bg-subtle p-4 text-left align-bottom text-xs uppercase tracking-wide text-muted"> </th>
            {items.map((r) => {
              const style = typeStyle(r.school_type_code);
              return (
                <th key={r.id} className="border-l border-line p-4 text-left align-top">
                  <div className={`mb-3 h-1 rounded ${style.dot}`} />
                  <div className="flex items-start gap-3">
                    <InstitutionLogo name={r.name} website={r.website} typeCode={r.school_type_code} />
                    <div>
                      <Link href={institutionHref(r.id, r.name)} className="font-semibold leading-snug text-navy-900 hover:text-brand-700">
                        {r.name}
                      </Link>
                      <span className={`mt-1 block w-fit rounded-full px-2 py-0.5 text-xs font-medium ${style.badge}`}>{style.short}</span>
                    </div>
                  </div>
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {ROWS.map((row) => (
            <tr key={row.label} className="border-t border-line">
              <th scope="row" className="bg-subtle p-4 text-left text-xs font-semibold uppercase tracking-wide text-muted">
                {row.label}
              </th>
              {items.map((r) => (
                <td key={r.id} className="border-l border-line p-4 align-top text-ink">
                  {row.get(r) ?? <span className="text-muted">—</span>}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
