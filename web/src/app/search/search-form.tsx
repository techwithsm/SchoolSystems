'use client';

import Form from 'next/form';
import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { Search, SlidersHorizontal } from 'lucide-react';
import type { Filters, Option } from '@/lib/directory';
import { RADII } from '@/lib/radii';

interface Props {
  filters: Filters;
  countries: Option[];
  states: Option[];
  types: Option[];
  management: Option[];
}

const fmt = new Intl.NumberFormat('en');
const withCount = (o: Option) => (o.count !== undefined ? `${o.label} (${fmt.format(o.count)})` : o.label);

/**
 * Search and filters. A plain GET form (works without JavaScript); with
 * JavaScript, dropdowns apply immediately and typing searches after a short
 * pause. Sort, view and "near me" are kept as hidden fields.
 */
export function SearchForm({ filters, countries, states, types, management }: Props) {
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const qRef = useRef<HTMLInputElement>(null);
  const placeRef = useRef<HTMLInputElement>(null);
  const advancedActive = !!(filters.place || filters.management || filters.web || filters.yearFrom || filters.yearTo || filters.radius);
  const [showMore, setShowMore] = useState(advancedActive);

  // The form is not re-created on every search (typing would lose focus), so
  // text boxes follow the URL (e.g. "Clear all", Back) only while not in use.
  useEffect(() => {
    for (const [ref, v] of [
      [qRef, filters.q],
      [placeRef, filters.place],
    ] as const) {
      if (ref.current && document.activeElement !== ref.current) ref.current.value = v;
    }
  }, [filters.q, filters.place]);

  const submit = (e: ChangeEvent<HTMLSelectElement | HTMLInputElement>) => e.currentTarget.form?.requestSubmit();
  const submitSoon = (e: ChangeEvent<HTMLInputElement>) => {
    const form = e.currentTarget.form;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => form?.requestSubmit(), 450);
  };
  // A new country invalidates the chosen state.
  const changeCountry = (e: ChangeEvent<HTMLSelectElement>) => {
    const state = e.currentTarget.form?.elements.namedItem('state');
    if (state instanceof HTMLSelectElement) state.value = '';
    submit(e);
  };

  return (
    <Form
      action="/search"
      role="search"
      aria-label="Search institutions"
      className="space-y-3"
      onSubmit={(e) => {
        // Leave empty fields out of the URL (/search?country=IN, not ?q=&country=IN&place=).
        const off: (HTMLInputElement | HTMLSelectElement)[] = [];
        for (const el of Array.from(e.currentTarget.elements)) {
          if ((el instanceof HTMLInputElement || el instanceof HTMLSelectElement) && el.name && !el.value && !el.disabled) {
            el.disabled = true;
            off.push(el);
          }
        }
        setTimeout(() => off.forEach((el) => (el.disabled = false)), 0);
      }}
    >
      {filters.near && <input type="hidden" name="near" value={`${filters.near.lat},${filters.near.lng}`} />}
      {filters.sort !== (filters.near ? 'nearest' : filters.q ? 'relevance' : 'name') && <input type="hidden" name="sort" value={filters.sort} />}
      {filters.view === 'map' && <input type="hidden" name="view" value="map" />}
      {filters.area && <input type="hidden" name="area" value={`${filters.area.s},${filters.area.w},${filters.area.n},${filters.area.e}`} />}

      <div className="relative">
        <label htmlFor="q" className="sr-only">
          Institution name
        </label>
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden />
        <input
          id="q"
          ref={qRef}
          name="q"
          type="search"
          defaultValue={filters.q}
          onChange={submitSoon}
          placeholder="Search by name, e.g. Stanford, IIT Bombay"
          maxLength={100}
          autoComplete="off"
          className="input h-11 pl-9 text-[15px]"
        />
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div>
          <label htmlFor="f-country" className="sr-only">
            Country
          </label>
          <select id="f-country" name="country" defaultValue={filters.country} onChange={changeCountry} className="input">
            <option value="">All countries</option>
            {countries.map((o) => (
              <option key={o.value} value={o.value}>
                {withCount(o)}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="f-state" className="sr-only">
            State or province
          </label>
          <select
            id="f-state"
            name="state"
            defaultValue={filters.state}
            onChange={submit}
            disabled={!filters.country || states.length === 0}
            className="input"
            title={filters.country ? undefined : 'Choose a country first'}
          >
            <option value="">{filters.country ? 'All states / provinces' : 'State / province'}</option>
            {states.map((o) => (
              <option key={o.value} value={o.value}>
                {withCount(o)}
              </option>
            ))}
          </select>
        </div>
        <div className="col-span-2">
          <label htmlFor="f-type" className="sr-only">
            Institution type
          </label>
          <select id="f-type" name="type" defaultValue={filters.type} onChange={submit} className="input">
            <option value="">All types</option>
            {types.map((o) => (
              <option key={o.value} value={o.value}>
                {withCount(o)}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div>
        <button
          type="button"
          onClick={() => setShowMore((v) => !v)}
          aria-expanded={showMore}
          aria-controls="more-filters"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-brand-700 hover:text-brand-600"
        >
          <SlidersHorizontal className="h-4 w-4" aria-hidden />
          {showMore ? 'Fewer filters' : 'More filters'}
          {advancedActive && !showMore && <span className="rounded-full bg-brand-600 px-1.5 text-xs text-white">on</span>}
        </button>
        <div id="more-filters" hidden={!showMore} className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
          <div>
            <label htmlFor="f-place" className="label">
              City or district
            </label>
            <input
              id="f-place"
              ref={placeRef}
              name="place"
              type="search"
              defaultValue={filters.place}
              onChange={submitSoon}
              placeholder="e.g. Pune, Toronto"
              maxLength={100}
              className="input"
            />
          </div>
          <div>
            <label htmlFor="f-management" className="label">
              Management
            </label>
            <select id="f-management" name="management" defaultValue={filters.management} onChange={submit} className="input">
              <option value="">Any</option>
              {management.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>
          <fieldset className="sm:col-span-2">
            <legend className="label">Year established</legend>
            <div className="flex items-center gap-2">
              <label htmlFor="f-from" className="sr-only">
                From year
              </label>
              <input
                id="f-from"
                name="from"
                type="number"
                inputMode="numeric"
                min={1000}
                max={2100}
                placeholder="From"
                defaultValue={filters.yearFrom ?? ''}
                onBlur={(e) => e.currentTarget.value !== String(filters.yearFrom ?? '') && e.currentTarget.form?.requestSubmit()}
                className="input"
              />
              <span className="text-muted" aria-hidden>
                –
              </span>
              <label htmlFor="f-to" className="sr-only">
                To year
              </label>
              <input
                id="f-to"
                name="to"
                type="number"
                inputMode="numeric"
                min={1000}
                max={2100}
                placeholder="To"
                defaultValue={filters.yearTo ?? ''}
                onBlur={(e) => e.currentTarget.value !== String(filters.yearTo ?? '') && e.currentTarget.form?.requestSubmit()}
                className="input"
              />
            </div>
            <p className="mt-1 text-xs text-muted">Institutions without a recorded year are left out when you set a year.</p>
          </fieldset>
          <label className="flex cursor-pointer items-center gap-2 text-sm text-ink sm:col-span-2">
            <input type="checkbox" name="web" value="1" defaultChecked={filters.web} onChange={submit} className="h-4 w-4 accent-brand-600" />
            Has a working website
          </label>
          {filters.near && (
            <div className="sm:col-span-2">
              <label htmlFor="f-km" className="label">
                Distance from your location
              </label>
              <select id="f-km" name="km" defaultValue={filters.radius ?? ''} onChange={submit} className="input">
                <option value="">Any distance</option>
                {RADII.map((r) => (
                  <option key={r} value={r}>
                    Within {r} km
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      </div>

      {/* Without JavaScript the form still works with this button. */}
      <noscript>
        <button type="submit" className="btn-primary w-full">
          Search
        </button>
      </noscript>
    </Form>
  );
}
