'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useId, useRef, useState } from 'react';
import { institutionHref } from '@/lib/text';
import { typeStyle } from './type-style';

interface Item {
  id: string;
  name: string;
  city: string | null;
  subdivision_name: string | null;
  country_name: string;
  school_type_code: string;
}

/**
 * Search box with suggestions while typing (from 2 letters). Arrow keys and
 * Enter pick a suggestion; Enter without one searches for the text.
 */
export function SuggestBox({
  defaultValue = '',
  size = 'md',
  placeholder = 'Search 40,000+ schools, colleges and universities',
  autoFocus = false,
  extraParams,
}: {
  defaultValue?: string;
  size?: 'md' | 'lg';
  placeholder?: string;
  autoFocus?: boolean;
  /** Filters kept when searching (e.g. the current country on a country page). */
  extraParams?: Record<string, string>;
}) {
  const router = useRouter();
  const [value, setValue] = useState(defaultValue);
  const [items, setItems] = useState<Item[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [loading, setLoading] = useState(false);
  const listId = useId();
  const reqId = useRef(0);

  useEffect(() => {
    const q = value.trim();
    if (q.length < 2) return; // the list is hidden below 2 letters
    const id = ++reqId.current;
    const t = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await fetch(`/api/suggest?q=${encodeURIComponent(q)}`);
        const body = (await res.json()) as { items: Item[] };
        if (id === reqId.current) {
          setItems(body.items ?? []);
          setActive(-1);
        }
      } catch {
        if (id === reqId.current) setItems([]);
      } finally {
        if (id === reqId.current) setLoading(false);
      }
    }, 180);
    return () => clearTimeout(t);
  }, [value]);

  const search = () => {
    const sp = new URLSearchParams(extraParams);
    if (value.trim()) sp.set('q', value.trim());
    setOpen(false);
    router.push(`/search${sp.toString() ? `?${sp}` : ''}`);
  };

  const big = size === 'lg';
  return (
    <div className="relative w-full">
      <form
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          if (active >= 0 && items[active]) router.push(institutionHref(items[active].id, items[active].name));
          else search();
        }}
        className={`flex items-center gap-2 rounded-2xl border border-cyan-200 bg-white shadow-sm focus-within:border-teal-400 focus-within:ring-4 focus-within:ring-cyan-100 ${
          big ? 'p-2 pl-5' : 'p-1.5 pl-4'
        }`}
      >
        <span aria-hidden className={big ? 'text-xl' : 'text-base'}>
          🔎
        </span>
        <input
          type="search"
          value={value}
          autoFocus={autoFocus}
          onChange={(e) => {
            setValue(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 150)}
          onKeyDown={(e) => {
            if (!open || !items.length) return;
            if (e.key === 'ArrowDown') {
              e.preventDefault();
              setActive((a) => Math.min(a + 1, items.length - 1));
            } else if (e.key === 'ArrowUp') {
              e.preventDefault();
              setActive((a) => Math.max(a - 1, -1));
            } else if (e.key === 'Escape') setOpen(false);
          }}
          placeholder={placeholder}
          aria-label="Search institutions"
          role="combobox"
          aria-expanded={open && items.length > 0}
          aria-controls={listId}
          aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
          autoComplete="off"
          maxLength={100}
          className={`min-w-0 flex-1 bg-transparent text-sky-950 outline-none placeholder:text-sky-400 ${big ? 'py-2 text-lg' : 'py-1.5 text-sm'}`}
        />
        <button
          type="submit"
          className={`shrink-0 rounded-xl bg-gradient-to-r from-cyan-500 to-teal-500 font-semibold text-white shadow-sm hover:from-cyan-600 hover:to-teal-600 ${
            big ? 'px-6 py-3' : 'px-4 py-2 text-sm'
          }`}
        >
          Search
        </button>
      </form>

      {open && value.trim().length >= 2 && (items.length > 0 || loading) && (
        <ul
          id={listId}
          role="listbox"
          className="absolute z-30 mt-2 max-h-96 w-full overflow-auto rounded-2xl border border-cyan-100 bg-white p-1 shadow-xl panel-scroll"
        >
          {loading && items.length === 0 && <li className="px-4 py-3 text-sm text-sky-600">Searching…</li>}
          {items.map((it, i) => {
            const style = typeStyle(it.school_type_code);
            return (
              <li
                key={it.id}
                id={`${listId}-${i}`}
                role="option"
                aria-selected={i === active}
                onMouseDown={(e) => {
                  e.preventDefault();
                  router.push(institutionHref(it.id, it.name));
                }}
                onMouseEnter={() => setActive(i)}
                className={`flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2 ${i === active ? 'bg-cyan-50' : ''}`}
              >
                <span aria-hidden className="text-lg">
                  {style.icon}
                </span>
                <span className="min-w-0">
                  <span className="block truncate font-medium text-sky-950">{it.name}</span>
                  <span className="block truncate text-xs text-sky-600">
                    {[it.city, it.subdivision_name, it.country_name].filter(Boolean).join(', ')}
                  </span>
                </span>
              </li>
            );
          })}
          {items.length > 0 && (
            <li
              role="option"
              aria-selected={false}
              onMouseDown={(e) => {
                e.preventDefault();
                search();
              }}
              className="cursor-pointer rounded-xl px-3 py-2 text-sm font-medium text-teal-700 hover:bg-cyan-50"
            >
              See all results for “{value.trim()}” →
            </li>
          )}
        </ul>
      )}
    </div>
  );
}
