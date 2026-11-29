'use client';

import { useCallback, useEffect, useSyncExternalStore } from 'react';
import { Bookmark, BookmarkCheck } from 'lucide-react';

/**
 * Shortlist (saved institutions) and recently viewed, kept in this browser
 * only (localStorage): no account needed. Every read/write is guarded because
 * storage can be unavailable (private mode, blocked cookies).
 */
const SHORTLIST_KEY = 'ssd.shortlist.v1';
const RECENT_KEY = 'ssd.recent.v1';
const EVENT = 'ssd-storage';
const MAX_SHORTLIST = 12;
const MAX_RECENT = 10;

export interface SavedItem {
  id: string;
  name: string;
  place: string;
}

function read(key: string): SavedItem[] {
  try {
    const v = JSON.parse(localStorage.getItem(key) ?? '[]');
    return Array.isArray(v) ? v.filter((x) => x && typeof x.id === 'string' && typeof x.name === 'string') : [];
  } catch {
    return [];
  }
}

function write(key: string, items: SavedItem[]) {
  try {
    localStorage.setItem(key, JSON.stringify(items));
  } catch {
    /* storage unavailable: feature silently off */
  }
  window.dispatchEvent(new Event(EVENT));
}

// Snapshot caching so useSyncExternalStore gets stable references.
const cacheMap = new Map<string, { raw: string | null; value: SavedItem[] }>();
function snapshot(key: string): SavedItem[] {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(key);
  } catch {
    raw = null;
  }
  const hit = cacheMap.get(key);
  if (hit && hit.raw === raw) return hit.value;
  const value = read(key);
  cacheMap.set(key, { raw, value });
  return value;
}
const EMPTY: SavedItem[] = [];

function subscribe(cb: () => void) {
  window.addEventListener(EVENT, cb);
  window.addEventListener('storage', cb);
  return () => {
    window.removeEventListener(EVENT, cb);
    window.removeEventListener('storage', cb);
  };
}

export function useShortlist() {
  const items = useSyncExternalStore(subscribe, () => snapshot(SHORTLIST_KEY), () => EMPTY);
  const has = useCallback((id: string) => items.some((i) => i.id === id), [items]);
  const toggle = useCallback((item: SavedItem) => {
    const cur = read(SHORTLIST_KEY);
    const next = cur.some((i) => i.id === item.id)
      ? cur.filter((i) => i.id !== item.id)
      : [item, ...cur].slice(0, MAX_SHORTLIST);
    write(SHORTLIST_KEY, next);
  }, []);
  const clear = useCallback(() => write(SHORTLIST_KEY, []), []);
  return { items, has, toggle, clear, max: MAX_SHORTLIST };
}

export function useRecent() {
  return useSyncExternalStore(subscribe, () => snapshot(RECENT_KEY), () => EMPTY);
}

/** Star button: add to / remove from the shortlist. */
export function ShortlistButton({ item, compact = false }: { item: SavedItem; compact?: boolean }) {
  const { has, toggle, items, max } = useShortlist();
  const saved = has(item.id);
  const full = !saved && items.length >= max;
  return (
    <button
      type="button"
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        if (!full) toggle(item);
      }}
      disabled={full}
      aria-pressed={saved}
      title={full ? `Shortlist is full (${max})` : saved ? 'Remove from shortlist' : 'Add to shortlist'}
      aria-label={compact ? (saved ? `Remove ${item.name} from shortlist` : `Add ${item.name} to shortlist`) : undefined}
      className={`inline-flex items-center justify-center gap-1.5 rounded-lg border text-sm font-medium transition disabled:opacity-50 ${
        compact ? 'h-8 w-8' : 'px-3 py-1.5'
      } ${saved ? 'border-brand-100 bg-brand-50 text-brand-700' : 'border-line bg-white text-ink hover:border-slate-300 hover:bg-subtle'}`}
    >
      {saved ? <BookmarkCheck className="h-4 w-4" aria-hidden /> : <Bookmark className="h-4 w-4" aria-hidden />}
      {!compact && (saved ? 'Saved' : 'Save')}
    </button>
  );
}

/** Header link with the number of saved institutions. */
export function ShortlistCount() {
  const { items } = useShortlist();
  if (!items.length) return null;
  return <span className="ml-1 rounded-full bg-brand-600 px-1.5 text-xs font-semibold text-white">{items.length}</span>;
}

/** Records a profile visit in "recently viewed". Renders nothing. */
export function TrackRecent({ item }: { item: SavedItem }) {
  useEffect(() => {
    const cur = read(RECENT_KEY).filter((i) => i.id !== item.id);
    write(RECENT_KEY, [item, ...cur].slice(0, MAX_RECENT));
  }, [item]);
  return null;
}
