'use client';

import Link from 'next/link';
import { useEffect, useRef } from 'react';
import { ArrowRight, Globe, Map as MapIcon, MapPin, Phone, ShieldCheck } from 'lucide-react';
import { InstitutionLogo } from '@/components/institution-logo';
import { ShortlistButton } from '@/components/shortlist';
import { typeStyle } from '@/components/type-style';
import type { InstitutionRow } from '@/lib/directory';
import { institutionHref } from '@/lib/text';
import { useDiscovery } from './discovery';

/**
 * Result card. Clicking it selects the institution (marker highlighted and
 * brought into view on the map); hovering highlights the marker.
 */
export function ResultCard({ row }: { row: InstitutionRow & { verification_status?: string } }) {
  const { selectedId, selectSource, select, hover, setMobileView } = useDiscovery();
  const selected = selectedId === row.id;
  const ref = useRef<HTMLElement>(null);

  // Selected on the map: scroll the card into view.
  useEffect(() => {
    if (selected && selectSource === 'map') ref.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [selected, selectSource]);

  const style = typeStyle(row.school_type_code);
  const place = [row.city ?? row.district, row.subdivision_name, row.country_name].filter(Boolean).join(', ');
  const facts = [row.local_type ?? style.short, row.management_label, row.year_established ? `Est. ${row.year_established}` : null].filter(
    (x): x is string => !!x,
  );
  const hasLocation = row.latitude != null && row.longitude != null;
  const profile = institutionHref(row.id, row.name);

  return (
    <article
      ref={ref}
      onMouseEnter={() => hover(row.id)}
      onMouseLeave={() => hover(null)}
      className={`group relative rounded-xl border bg-white p-4 transition ${
        selected ? 'border-brand-600 shadow-[var(--shadow-raised)] ring-1 ring-brand-600' : 'border-line shadow-[var(--shadow-card)] hover:border-slate-300 hover:shadow-[var(--shadow-raised)]'
      }`}
    >
      <div className="flex gap-3">
        <InstitutionLogo name={row.name} website={row.website} typeCode={row.school_type_code} size={40} />
        <div className="min-w-0 flex-1">
          <h3 className="pr-9 font-semibold leading-snug text-navy-900">
            <button
              type="button"
              onClick={() => select(selected ? null : row.id, 'list')}
              aria-pressed={selected}
              aria-label={`${row.name}: ${selected ? 'deselect' : 'show on map'}`}
              className="line-clamp-2 text-left after:absolute after:inset-0 after:rounded-xl focus-visible:outline-none group-has-[:focus-visible]:underline"
            >
              {row.name}
            </button>
          </h3>
          {place && (
            <p className="mt-0.5 flex items-start gap-1 text-sm text-muted">
              <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
              <span className="line-clamp-1">
                {place}
                {row.distance_km != null && (
                  <span className="ml-1 font-medium text-brand-700">· {row.distance_km < 1 ? '<1' : Math.round(row.distance_km)} km</span>
                )}
              </span>
            </p>
          )}

          <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
            {facts.length > 0 && (
              <span className="inline-flex items-center gap-1.5 rounded-md bg-subtle px-2 py-0.5 text-xs font-medium text-ink">
                <span className={`h-2 w-2 rounded-full ${style.dot}`} aria-hidden />
                {facts[0]}
              </span>
            )}
            {facts.slice(1).map((f) => (
              <span key={f} className="tag">
                {f}
              </span>
            ))}
            {row.verification_status === 'verified' && (
              <span className="inline-flex items-center gap-1 rounded-md bg-green-50 px-2 py-0.5 text-xs font-medium text-verified">
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden /> Verified
              </span>
            )}
          </div>

          <div className="relative z-10 mt-3 flex items-center gap-3 text-sm">
            <Link href={profile} className="inline-flex items-center gap-1 font-medium text-brand-700 hover:text-brand-600 hover:underline">
              View profile <ArrowRight className="h-3.5 w-3.5" aria-hidden />
            </Link>
            {hasLocation && (
              <button
                type="button"
                onClick={() => {
                  select(row.id, 'list');
                  setMobileView('map');
                }}
                className="inline-flex items-center gap-1 font-medium text-muted hover:text-ink lg:hidden"
              >
                <MapIcon className="h-3.5 w-3.5" aria-hidden /> On map
              </button>
            )}
            <span className="ml-auto flex items-center gap-2 text-muted">
              {row.website && (
                <span title="Website on record">
                  <Globe className="h-3.5 w-3.5" aria-hidden />
                  <span className="sr-only">Website on record</span>
                </span>
              )}
              {row.phone && (
                <span title="Phone on record">
                  <Phone className="h-3.5 w-3.5" aria-hidden />
                  <span className="sr-only">Phone on record</span>
                </span>
              )}
            </span>
          </div>
        </div>
      </div>
      <span className="absolute right-3 top-3 z-10">
        <ShortlistButton compact item={{ id: row.id, name: row.name, place }} />
      </span>
    </article>
  );
}
