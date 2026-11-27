import { Suspense } from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { connection } from 'next/server';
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
        <h1 className="text-3xl font-semibold tracking-tight text-sky-950">Compare institutions</h1>
        <p className="text-sky-700">
          Up to 3 side by side. Add institutions with ☆ Save, then compare them from your{' '}
          <Link href="/shortlist" className="font-medium text-teal-700 underline">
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
  { label: 'Phone', get: (r) => (r.phone ? <a href={`tel:${r.phone.replace(/[^+0-9]/g, '')}`} className="text-teal-700 underline">{r.phone}</a> : null) },
  { label: 'Email', get: (r) => (r.email ? <a href={`mailto:${r.email}`} className="break-all text-teal-700 underline">{r.email}</a> : null) },
  {
    label: 'Website',
    get: (r) =>
      r.website ? (
        <a href={r.website} target="_blank" rel="noopener noreferrer nofollow" className="break-all text-teal-700 underline">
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
      <p className="rounded-xl border border-cyan-100 bg-white p-6 text-sky-800">
        Choose at least two institutions to compare. Save them with ☆ on any result or profile, then open your{' '}
        <Link href="/shortlist" className="font-medium text-teal-700 underline">
          shortlist
        </Link>
        .
      </p>
    );
  }

  return (
    <div className="overflow-x-auto rounded-2xl border border-cyan-100 bg-white shadow-sm">
      <table className="w-full min-w-[640px] table-fixed text-sm">
        <thead>
          <tr>
            <th className="w-40 bg-sky-50 p-4 text-left align-bottom text-xs uppercase tracking-wide text-sky-600"> </th>
            {items.map((r) => {
              const style = typeStyle(r.school_type_code);
              return (
                <th key={r.id} className="border-l border-cyan-50 p-4 text-left align-top">
                  <div className={`mb-3 h-1 rounded ${style.accent}`} />
                  <div className="flex items-start gap-3">
                    <InstitutionLogo name={r.name} website={r.website} typeCode={r.school_type_code} />
                    <div>
                      <Link href={institutionHref(r.id, r.name)} className="font-semibold leading-snug text-sky-950 hover:text-teal-700">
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
            <tr key={row.label} className="border-t border-cyan-50">
              <th scope="row" className="bg-sky-50 p-4 text-left text-xs font-semibold uppercase tracking-wide text-sky-600">
                {row.label}
              </th>
              {items.map((r) => (
                <td key={r.id} className="border-l border-cyan-50 p-4 align-top text-sky-900">
                  {row.get(r) ?? <span className="text-sky-400">—</span>}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
