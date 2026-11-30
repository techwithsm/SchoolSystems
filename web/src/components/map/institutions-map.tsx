'use client';

import 'leaflet/dist/leaflet.css';
import 'leaflet.markercluster/dist/MarkerCluster.css';
import 'leaflet.markercluster/dist/MarkerCluster.Default.css';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Maximize2, Search } from 'lucide-react';
import { useDiscovery } from '@/app/search/discovery';
import { typeStyle } from '../type-style';
import { MapPreview } from './map-preview';

type Point = [id: string, name: string, lat: number, lng: number, type: string];
type MarkerState = 'normal' | 'hover' | 'selected';

const escapeHtml = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

function markerHtml(hex: string, state: MarkerState): string {
  const size = state === 'selected' ? 22 : state === 'hover' ? 18 : 13;
  const ring = state === 'selected' ? `box-shadow:0 0 0 5px rgb(22 140 135 / .30),0 2px 6px rgba(0,0,0,.35);` : 'box-shadow:0 1px 3px rgba(0,0,0,.35);';
  return `<span style="display:block;width:${size}px;height:${size}px;border-radius:9999px;background:${hex};border:${state === 'normal' ? 2 : 3}px solid white;${ring}transition:all .15s"></span>`;
}

/**
 * Discover map: clustered markers for every institution matching the filters,
 * in sync with the result list (shared selection and hover state).
 */
export function InstitutionsMap({
  query,
  nearLat = null,
  nearLng = null,
}: {
  /** Query string of the current filters, for /api/map-points. */
  query: string;
  /** Visitor location (plain numbers so the map is not rebuilt on every page update). */
  nearLat?: number | null;
  nearLng?: number | null;
}) {
  const { selectedId, selectSource, hoveredId, select, mobileView } = useDiscovery();
  const ref = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'empty' | 'error'>('loading');
  const [info, setInfo] = useState<{ count: number; capped: boolean } | null>(null);
  const [pointIds, setPointIds] = useState<Set<string>>(() => new Set());
  // The visitor moved the map: offer to narrow the list to the visible area.
  const [moved, setMoved] = useState(false);
  const router = useRouter();

  const searchThisArea = useCallback(() => {
    const m = lib.current?.map;
    if (!m) return;
    const b = m.getBounds();
    const r4 = (n: number) => Math.round(n * 1e4) / 1e4;
    const wrap = (lng: number) => ((((lng + 180) % 360) + 360) % 360) - 180;
    const url = new URL(window.location.href);
    url.searchParams.set('area', [r4(b.getSouth()), r4(wrap(b.getWest())), r4(b.getNorth()), r4(wrap(b.getEast()))].join(','));
    url.searchParams.delete('page');
    url.searchParams.delete('sel');
    setMoved(false);
    router.push(`${url.pathname}?${url.searchParams}`, { scroll: false });
  }, [router]);

  // Leaflet objects live outside React state.
  const lib = useRef<{
    L: typeof import('leaflet');
    map: import('leaflet').Map;
    cluster: import('leaflet').MarkerClusterGroup;
    markers: Map<string, { marker: import('leaflet').Marker; hex: string }>;
    bounds: import('leaflet').LatLngBounds | null;
    fitted: boolean;
  } | null>(null);
  const styled = useRef<{ selected: string | null; hover: string | null }>({ selected: null, hover: null });
  const selectRef = useRef(select);
  useEffect(() => {
    selectRef.current = select;
  }, [select]);

  const setIcon = useCallback((id: string | null, state: MarkerState) => {
    const l = lib.current;
    const m = id ? l?.markers.get(id) : undefined;
    if (!l || !m) return;
    const size = state === 'selected' ? 22 : state === 'hover' ? 18 : 13;
    m.marker.setIcon(l.L.divIcon({ className: '', html: markerHtml(m.hex, state), iconSize: [size, size], iconAnchor: [size / 2, size / 2] }));
    m.marker.setZIndexOffset(state === 'normal' ? 0 : state === 'hover' ? 900 : 1000);
  }, []);

  const fitAll = useCallback(() => {
    const l = lib.current;
    if (!l?.bounds) return;
    l.map.fitBounds(l.bounds, { padding: [40, 40], maxZoom: 13 });
  }, []);

  // Build the map whenever the filters change.
  useEffect(() => {
    let cancelled = false;
    let observer: ResizeObserver | null = null;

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

      const map = L.map(ref.current, { scrollWheelZoom: true, worldCopyJump: true, zoomControl: false }).setView([20, 10], 2);
      L.control.zoom({ position: 'topright' }).addTo(map);
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      }).addTo(map);

      const cluster = L.markerClusterGroup({ chunkedLoading: true, showCoverageOnHover: false, maxClusterRadius: 50 });
      const markers = new Map<string, { marker: import('leaflet').Marker; hex: string }>();
      for (const [id, name, lat, lng, type] of body.points) {
        const hex = typeStyle(type).hex;
        const marker = L.marker([lat, lng], {
          icon: L.divIcon({ className: '', html: markerHtml(hex, 'normal'), iconSize: [13, 13], iconAnchor: [6.5, 6.5] }),
          title: name,
          alt: name,
          keyboard: true,
        });
        marker.bindTooltip(escapeHtml(name), { direction: 'top', offset: [0, -8] });
        marker.on('click', () => selectRef.current(id, 'map'));
        markers.set(id, { marker, hex });
        cluster.addLayer(marker);
      }
      map.addLayer(cluster);
      map.on('click', () => selectRef.current(null, 'map'));
      // Only moves made by the visitor (drag, wheel, pinch, +/-) count.
      map.on('dragend', () => setMoved(true));
      ref.current.addEventListener('wheel', () => setMoved(true), { passive: true });
      map.on('zoomstart', (e) => {
        if ((e as unknown as { originalEvent?: Event }).originalEvent || map.getContainer().matches(':hover')) setMoved(true);
      });

      let bounds: import('leaflet').LatLngBounds | null = null;
      if (body.points.length) {
        bounds = L.latLngBounds(body.points.map((p) => [p[2], p[3]] as [number, number]));
      }
      if (nearLat != null && nearLng != null) {
        L.circleMarker([nearLat, nearLng], { radius: 8, color: '#0b1f33', fillColor: '#2aa39d', fillOpacity: 1, weight: 3 })
          .bindTooltip('Your location')
          .addTo(map);
        bounds = bounds ? bounds.extend([nearLat, nearLng]) : L.latLngBounds([[nearLat, nearLng]]);
      }
      lib.current = { L, map, cluster, markers, bounds, fitted: false };
      styled.current = { selected: null, hover: null };

      // Fit once the container has a size (it can be hidden on phones).
      const fitWhenVisible = () => {
        const l = lib.current;
        if (!l || !ref.current || ref.current.clientWidth === 0) return;
        l.map.invalidateSize();
        if (!l.fitted) {
          l.fitted = true;
          if (nearLat != null && nearLng != null) l.map.setView([nearLat, nearLng], 11);
          else if (l.bounds) l.map.fitBounds(l.bounds, { padding: [40, 40], maxZoom: 13 });
        }
      };
      observer = new ResizeObserver(fitWhenVisible);
      observer.observe(ref.current);
      fitWhenVisible();

      setPointIds(new Set(markers.keys()));
      setInfo({ count: body.points.length, capped: body.capped });
      setStatus(body.points.length ? 'ready' : 'empty');
    })().catch(() => !cancelled && setStatus('error'));

    return () => {
      cancelled = true;
      observer?.disconnect();
      lib.current?.map.remove();
      lib.current = null;
    };
  }, [query, nearLat, nearLng]);

  // Selection: enlarge the marker; bring it into view unless it was clicked on the map.
  useEffect(() => {
    if (status !== 'ready') return;
    const prev = styled.current.selected;
    if (prev && prev !== selectedId) setIcon(prev, prev === styled.current.hover ? 'hover' : 'normal');
    styled.current.selected = selectedId;
    const l = lib.current;
    const m = selectedId ? l?.markers.get(selectedId) : undefined;
    if (!l || !m || !selectedId) return;
    if (selectSource === 'map') {
      setIcon(selectedId, 'selected');
      return;
    }
    l.cluster.zoomToShowLayer(m.marker, () => {
      setIcon(selectedId, 'selected');
      const target = Math.max(l.map.getZoom(), 12);
      l.map.setView(m.marker.getLatLng(), target, { animate: true });
    });
  }, [selectedId, selectSource, status, setIcon]);

  // Hover in the list: highlight the marker (when it is not inside a cluster).
  useEffect(() => {
    if (status !== 'ready') return;
    const prev = styled.current.hover;
    if (prev && prev !== hoveredId && prev !== styled.current.selected) setIcon(prev, 'normal');
    styled.current.hover = hoveredId;
    if (hoveredId && hoveredId !== styled.current.selected) setIcon(hoveredId, 'hover');
  }, [hoveredId, status, setIcon]);

  // Phones: the map becomes visible after switching tabs.
  useEffect(() => {
    if (mobileView === 'map') setTimeout(() => lib.current?.map.invalidateSize(), 50);
  }, [mobileView]);

  const hasLocation = selectedId ? pointIds.has(selectedId) : false;

  return (
    <div className="relative h-full w-full bg-[#eef2f6]">
      <div ref={ref} className="h-full w-full" aria-label="Map of institutions" role="region" />

      {status !== 'ready' && (
        <div className="absolute inset-0 z-[500] grid place-items-center bg-white/60 text-sm text-muted">
          <p className="card px-4 py-3">
            {status === 'loading' && 'Loading map…'}
            {status === 'empty' && 'No institutions with a map location match this search.'}
            {status === 'error' && 'The map is not available right now.'}
          </p>
        </div>
      )}

      {status === 'ready' && info && (
        <div className="pointer-events-none absolute left-3 top-3 z-[500] flex flex-wrap items-center gap-2">
          <div className="pointer-events-auto rounded-lg border border-line bg-white/95 px-3 py-1.5 text-xs text-muted shadow-[var(--shadow-card)] backdrop-blur">
            <span className="font-semibold text-ink">{info.count.toLocaleString('en')}</span> on the map
            {info.capped && <span> · first 20,000, narrow the filters to see all</span>}
            <span className="ml-3 hidden items-center gap-3 sm:inline-flex" aria-label="Legend">
              {[
                ['University', typeStyle('higher_ed_university').hex],
                ['College', typeStyle('higher_ed_college').hex],
                ['Other', typeStyle(null).hex],
              ].map(([label, hex]) => (
                <span key={label} className="inline-flex items-center gap-1">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ background: hex }} aria-hidden />
                  {label}
                </span>
              ))}
            </span>
          </div>
          <button type="button" onClick={fitAll} className="pointer-events-auto icon-btn h-8 w-8 shadow-[var(--shadow-card)]" title="Show all results" aria-label="Show all results on the map">
            <Maximize2 className="h-4 w-4" aria-hidden />
          </button>
        </div>
      )}

      {status === 'ready' && moved && (
        <div className="absolute left-1/2 top-16 z-[550] -translate-x-1/2">
          <button type="button" onClick={searchThisArea} className="btn-primary btn-sm rounded-full px-4 py-2 shadow-[var(--shadow-overlay)]">
            <Search className="h-3.5 w-3.5" aria-hidden /> Search this area
          </button>
        </div>
      )}

      {selectedId && <MapPreview id={selectedId} hasLocation={hasLocation || status !== 'ready'} onClose={() => select(null, 'map')} />}
    </div>
  );
}
