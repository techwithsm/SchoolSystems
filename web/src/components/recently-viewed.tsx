'use client';

import Link from 'next/link';
import { institutionHref } from '@/lib/text';
import { useRecent } from './shortlist';

/** Institutions this visitor opened recently (stored in this browser only). */
export function RecentlyViewed({ title = 'Recently viewed' }: { title?: string }) {
  const items = useRecent();
  if (!items.length) return null;
  return (
    <section className="space-y-3">
      <h2 className="text-lg font-semibold text-sky-950">{title}</h2>
      <ul className="flex gap-3 overflow-x-auto pb-2 panel-scroll">
        {items.map((i) => (
          <li key={i.id} className="shrink-0">
            <Link
              href={institutionHref(i.id, i.name)}
              className="block w-60 rounded-xl border border-cyan-100 bg-white p-3 shadow-sm hover:border-cyan-300 hover:shadow-md"
            >
              <span className="line-clamp-2 font-medium text-sky-950">{i.name}</span>
              <span className="mt-1 block truncate text-xs text-sky-600">{i.place}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
