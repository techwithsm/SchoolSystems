'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ArrowRight, ExternalLink, MapPin, Navigation, X } from 'lucide-react';
import type { InstitutionRow } from '@/lib/directory';
import { institutionHref } from '@/lib/text';
import { InstitutionLogo } from '../institution-logo';
import { ShortlistButton } from '../shortlist';
import { typeStyle } from '../type-style';

const cache = new Map<string, InstitutionRow | null>();

/** Summary card over the map for the selected institution. */
export function MapPreview({ id, hasLocation, onClose }: { id: string; hasLocation: boolean; onClose: () => void }) {
  const [row, setRow] = useState<InstitutionRow | null | undefined>(() => cache.get(id));
  const [loadedId, setLoadedId] = useState(id);
  if (loadedId !== id) {
    setLoadedId(id);
    setRow(cache.get(id));
  }

  useEffect(() => {
    if (cache.has(id)) return;
    let cancelled = false;
    fetch(`/api/institutions?ids=${encodeURIComponent(id)}`)
      .then((r) => r.json())
      .then((b: { items: InstitutionRow[] }) => {
        const item = b.items?.[0] ?? null;
        cache.set(id, item);
        if (!cancelled) setRow(item);
      })
      .catch(() => !cancelled && setRow(null));
    return () => {
      cancelled = true;
    };
  }, [id]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const shell = 'absolute inset-x-3 bottom-3 z-[600] mx-auto max-w-md rounded-xl border border-line bg-white p-4 shadow-[var(--shadow-overlay)] sm:left-3 sm:right-auto sm:mx-0 sm:w-[400px]';

  if (row === undefined) {
    return (
      <div className={shell} aria-busy="true">
        <div className="flex animate-pulse gap-3">
          <span className="h-11 w-11 rounded-lg bg-subtle" />
          <span className="flex-1 space-y-2">
            <span className="block h-4 w-2/3 rounded bg-subtle" />
            <span className="block h-3 w-1/2 rounded bg-subtle" />
          </span>
        </div>
      </div>
    );
  }
  if (row === null) {
    return (
      <div className={shell} role="status">
        <p className="text-sm text-muted">This institution could not be loaded.</p>
      </div>
    );
  }

  const style = typeStyle(row.school_type_code);
  const place = [row.city ?? row.district, row.subdivision_name, row.country_name].filter(Boolean).join(', ');
  const facts = [row.local_type ?? style.short, row.management_label, row.year_established ? `Est. ${row.year_established}` : null].filter(Boolean);
  const lat = row.latitude != null ? Number(row.latitude) : null;
  const lng = row.longitude != null ? Number(row.longitude) : null;

  return (
    <section className={shell} aria-label={`Preview: ${row.name}`} aria-live="polite">
      <div className="flex items-start gap-3">
        <InstitutionLogo name={row.name} website={row.website} typeCode={row.school_type_code} size={44} />
        <div className="min-w-0 flex-1">
          <h3 className="font-semibold leading-snug text-navy-900">{row.name}</h3>
          {place && (
            <p className="mt-0.5 flex items-start gap-1 text-sm text-muted">
              <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
              {place}
            </p>
          )}
        </div>
        <button type="button" onClick={onClose} className="-mr-1 -mt-1 rounded-md p-1 text-muted hover:bg-subtle hover:text-ink" aria-label="Close preview">
          <X className="h-4 w-4" aria-hidden />
        </button>
      </div>
      {facts.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {facts.map((f) => (
            <span key={f} className="tag">
              {f}
            </span>
          ))}
        </div>
      )}
      {!hasLocation && <p className="mt-2 text-xs text-muted">No map location on record for this institution.</p>}
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <Link href={institutionHref(row.id, row.name)} className="btn-primary btn-sm">
          View profile <ArrowRight className="h-3.5 w-3.5" aria-hidden />
        </Link>
        {row.website && (
          <a href={row.website} target="_blank" rel="noopener noreferrer" className="btn-secondary btn-sm">
            Website <ExternalLink className="h-3.5 w-3.5" aria-hidden />
          </a>
        )}
        {lat != null && lng != null && (
          <a
            href={`https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-secondary btn-sm"
          >
            Directions <Navigation className="h-3.5 w-3.5" aria-hidden />
          </a>
        )}
        <span className="ml-auto">
          <ShortlistButton compact item={{ id: row.id, name: row.name, place }} />
        </span>
      </div>
    </section>
  );
}
