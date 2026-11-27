'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';

/**
 * Asks the browser for the visitor's location (with their permission) and
 * opens the search sorted by distance. The location stays in the URL only.
 */
export function NearMeButton({ baseParams = '', label = '📍 Near me', className }: { baseParams?: string; label?: string; className?: string }) {
  const router = useRouter();
  const [state, setState] = useState<'idle' | 'locating' | 'denied'>('idle');

  return (
    <button
      type="button"
      disabled={state === 'locating'}
      onClick={() => {
        if (!navigator.geolocation) return setState('denied');
        setState('locating');
        navigator.geolocation.getCurrentPosition(
          (pos) => {
            const sp = new URLSearchParams(baseParams);
            sp.delete('page');
            sp.delete('sel');
            sp.set('near', `${pos.coords.latitude.toFixed(4)},${pos.coords.longitude.toFixed(4)}`);
            sp.set('sort', 'nearest');
            setState('idle');
            router.push(`/search?${sp}`);
          },
          () => setState('denied'),
          { enableHighAccuracy: false, timeout: 10_000, maximumAge: 600_000 },
        );
      }}
      title={state === 'denied' ? 'Location is not available or was not allowed' : 'Show institutions near you'}
      className={
        className ??
        'inline-flex items-center gap-1 rounded-full border border-cyan-200 bg-white px-3 py-1.5 text-sm font-medium text-teal-800 shadow-sm hover:border-teal-400 disabled:opacity-60'
      }
    >
      {state === 'locating' ? 'Finding you…' : state === 'denied' ? '📍 Location unavailable' : label}
    </button>
  );
}
