'use client';

import 'leaflet/dist/leaflet.css';
import 'leaflet.markercluster/dist/MarkerCluster.css';
import 'leaflet.markercluster/dist/MarkerCluster.Default.css';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { typeStyle } from '../type-style';

type Point = [id: string, name: string, lat: number, lng: number, type: string];

const escapeHtml = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

/**
 * Clustered map of all institutions matching the current filters.
 * Clicking a dot opens its details (same page, ?sel=<id>).
 */
export function InstitutionsMap({
  query,
  selectHrefBase,
  nearLat = null,
  nearLng = null,
}: {
  /** Query string of the current filters, for /api/map-points. */
  query: string;
  /** Search URL without sel; '&sel=<id>' / '?sel=<id>' is appended. */
  selectHrefBase: string;
  /** Visitor location (plain numbers so the map is not rebuilt on every page update). */
  nearLat?: number | null;
  nearLng?: number | null;
}) {
  const near = nearLat != null && nearLng != null ? { lat: nearLat, lng: nearLng } : null;
  const ref = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const [status, setStatus] = useState<'loading' | 'ready' | 'empty' | 'error'>('loading');
  const [info, setInfo] = useState('');

  useEffect(() => {
    let cancelled = false;
    let map: import('leaflet').Map | null = null;

    (async () => {
      setStatus('loading');
      const L = (await import('leaflet')).default;
      // The cluster plugin extends the global L.
      (window as unknown as { L: typeof L }).L = L;
      await import('leaflet.markercluster');

      const res = await fetch(`/api/map-points?${query}`);
      const body = (await res.json()) as { points: Point[]; capped: boolean; error?: string };
      if (cancelled || !ref.current) return;
      if (body.error) {
        setStatus('error');
        return;
      }

      map = L.map(ref.current, { scrollWheelZoom: true, worldCopyJump: true }).setView([20, 10], 2);
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      }).addTo(map);

      const cluster = L.markerClusterGroup({ chunkedLoading: true, showCoverageOnHover: false, maxClusterRadius: 50 });
      const sep = selectHrefBase.includes('?') ? '&' : '?';
      for (const [id, name, lat, lng, type] of body.points) {
        const style = typeStyle(type);
        const marker = L.marker([lat, lng], {
          icon: L.divIcon({
            className: '',
            html: `<span style="display:block;width:14px;height:14px;border-radius:9999px;background:${style.hex};border:2px solid white;box-shadow:0 1px 3px rgba(0,0,0,.35)"></span>`,
            iconSize: [14, 14],
            iconAnchor: [7, 7],
          }),
          title: name,
        });
        marker.bindTooltip(escapeHtml(name), { direction: 'top', offset: [0, -6] });
        marker.on('click', () => router.push(`${selectHrefBase}${sep}sel=${id}`, { scroll: false }));
        cluster.addLayer(marker);
      }
      map.addLayer(cluster);

      if (near) {
        L.circleMarker([near.lat, near.lng], { radius: 8, color: '#0f766e', fillColor: '#5eead4', fillOpacity: 0.9, weight: 3 })
          .bindTooltip('You are here')
          .addTo(map);
      }
      if (body.points.length) {
        const bounds = L.latLngBounds(body.points.map((p) => [p[2], p[3]] as [number, number]));
        if (near) bounds.extend([near.lat, near.lng]);
        map.fitBounds(bounds, { padding: [30, 30], maxZoom: 13 });
        if (near) map.setView([near.lat, near.lng], 11);
      }
      setInfo(
        body.points.length
          ? `${body.points.length.toLocaleString('en')} institutions with a map location${body.capped ? ' (first 20,000; narrow the filters to see all)' : ''}.`
          : '',
      );
      setStatus(body.points.length ? 'ready' : 'empty');
    })().catch(() => !cancelled && setStatus('error'));

    return () => {
      cancelled = true;
      map?.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- near is derived from nearLat/nearLng
  }, [query, selectHrefBase, nearLat, nearLng, router]);

  return (
    <div className="space-y-2">
      <div className="relative overflow-hidden rounded-2xl border border-cyan-100 bg-sky-50 shadow-sm">
        <div ref={ref} className="h-[60vh] min-h-[380px] w-full" />
        {status !== 'ready' && (
          <div className="absolute inset-0 z-[500] grid place-items-center bg-white/70 text-sm text-sky-800">
            {status === 'loading' && 'Loading map…'}
            {status === 'empty' && 'None of these institutions has a map location yet.'}
            {status === 'error' && 'The map is not available right now.'}
          </div>
        )}
      </div>
      {info && <p className="text-xs text-sky-600">{info} Click a dot for details.</p>}
    </div>
  );
}
