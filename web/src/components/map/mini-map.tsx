'use client';

import 'leaflet/dist/leaflet.css';
import { useEffect, useRef } from 'react';

/** Small map with one pin, for an institution's profile. */
export function MiniMap({ lat, lng, label, colour = '#0d9488' }: { lat: number; lng: number; label: string; colour?: string }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let map: import('leaflet').Map | null = null;
    let cancelled = false;
    (async () => {
      const L = (await import('leaflet')).default;
      if (cancelled || !ref.current) return;
      map = L.map(ref.current, { scrollWheelZoom: false, dragging: !L.Browser.mobile, attributionControl: true }).setView([lat, lng], 15);
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      }).addTo(map);
      L.marker([lat, lng], {
        icon: L.divIcon({
          className: '',
          html: `<span style="display:block;width:20px;height:20px;border-radius:9999px;background:${colour};border:3px solid white;box-shadow:0 2px 6px rgba(0,0,0,.4)"></span>`,
          iconSize: [20, 20],
          iconAnchor: [10, 10],
        }),
        title: label,
      }).addTo(map);
    })();
    return () => {
      cancelled = true;
      map?.remove();
    };
  }, [lat, lng, label, colour]);

  return <div ref={ref} className="h-56 w-full overflow-hidden rounded-xl border border-cyan-100" aria-label={`Map of ${label}`} role="img" />;
}
