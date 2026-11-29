'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { List, Map as MapIcon } from 'lucide-react';

/**
 * Shared state of the Discover page: which institution is selected or hovered,
 * so the result list and the map stay in sync. The selection is mirrored in
 * the URL (?sel=…) with history.replaceState: shareable, no page reload.
 */
type Source = 'list' | 'map' | 'url';

interface DiscoveryState {
  selectedId: string | null;
  selectSource: Source;
  hoveredId: string | null;
  select: (id: string | null, source: Source) => void;
  hover: (id: string | null) => void;
  mobileView: 'list' | 'map';
  setMobileView: (v: 'list' | 'map') => void;
}

const Ctx = createContext<DiscoveryState | null>(null);

export function useDiscovery(): DiscoveryState {
  const v = useContext(Ctx);
  if (!v) throw new Error('useDiscovery must be used inside <DiscoveryShell>');
  return v;
}

function writeSelToUrl(id: string | null, view: 'list' | 'map') {
  try {
    const url = new URL(window.location.href);
    if (id) url.searchParams.set('sel', id);
    else url.searchParams.delete('sel');
    if (view === 'map') url.searchParams.set('view', 'map');
    else url.searchParams.delete('view');
    window.history.replaceState(window.history.state, '', url.toString());
  } catch {
    /* ignore */
  }
}

/**
 * Layout: results panel (≈40%) + map (≈60%) on large screens; a List/Map
 * switch on small screens. `panel` and `map` are rendered by the server page.
 */
export function DiscoveryShell({
  initialSelected,
  initialView,
  resultsKey,
  panel,
  map,
}: {
  initialSelected: string | null;
  initialView: 'list' | 'map';
  /** Changes with the filters/page: the result panel scrolls back to the top. */
  resultsKey: string;
  panel: ReactNode;
  map: ReactNode;
}) {
  const [selectedId, setSelectedId] = useState<string | null>(initialSelected);
  const [selectSource, setSelectSource] = useState<Source>('url');
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [mobileView, setMobileViewState] = useState<'list' | 'map'>(initialView);
  const panelRef = useRef<HTMLElement>(null);

  // A new search (URL) replaces the selection.
  const [prevInitial, setPrevInitial] = useState(initialSelected);
  if (prevInitial !== initialSelected) {
    setPrevInitial(initialSelected);
    setSelectedId(initialSelected);
    setSelectSource('url');
  }
  useEffect(() => {
    panelRef.current?.scrollTo({ top: 0 });
  }, [resultsKey]);

  const select = useCallback(
    (id: string | null, source: Source) => {
      setSelectedId(id);
      setSelectSource(source);
      writeSelToUrl(id, mobileView);
    },
    [mobileView],
  );
  const setMobileView = useCallback(
    (v: 'list' | 'map') => {
      setMobileViewState(v);
      writeSelToUrl(selectedId, v);
    },
    [selectedId],
  );

  const value = useMemo(
    () => ({ selectedId, selectSource, hoveredId, select, hover: setHoveredId, mobileView, setMobileView }),
    [selectedId, selectSource, hoveredId, select, mobileView, setMobileView],
  );

  return (
    <Ctx.Provider value={value}>
      <div className="lg:grid lg:h-[calc(100vh-var(--header-h))] lg:grid-cols-[minmax(400px,40%)_1fr]">
        {/* Mobile: List / Map switch */}
        <div className="sticky top-[var(--header-h)] z-[1000] flex justify-center border-b border-line bg-white/95 px-4 py-2 backdrop-blur lg:hidden">
          <div className="inline-flex rounded-lg bg-subtle p-1" role="tablist" aria-label="View">
            {(['list', 'map'] as const).map((v) => (
              <button
                key={v}
                type="button"
                role="tab"
                aria-selected={mobileView === v}
                onClick={() => setMobileView(v)}
                className={`inline-flex items-center gap-1.5 rounded-md px-4 py-1.5 text-sm font-medium transition ${
                  mobileView === v ? 'bg-white text-navy-900 shadow-sm' : 'text-muted'
                }`}
              >
                {v === 'list' ? <List className="h-4 w-4" aria-hidden /> : <MapIcon className="h-4 w-4" aria-hidden />}
                {v === 'list' ? 'List' : 'Map'}
              </button>
            ))}
          </div>
        </div>

        <section
          ref={panelRef}
          aria-label="Search and results"
          className={`panel-scroll border-line bg-canvas lg:block lg:overflow-y-auto lg:border-r ${mobileView === 'list' ? 'block' : 'hidden'}`}
        >
          {panel}
        </section>
        <section
          aria-label="Map"
          className={`relative h-[calc(100dvh-117px)] lg:block lg:h-full ${mobileView === 'map' ? 'block' : 'hidden'}`}
        >
          {map}
        </section>
      </div>
    </Ctx.Provider>
  );
}
