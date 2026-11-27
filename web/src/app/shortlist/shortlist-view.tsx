'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useShortlist } from '@/components/shortlist';
import { institutionHref } from '@/lib/text';

/** The visitor's saved institutions: pick up to 3 to compare, share, or remove. */
export function ShortlistView() {
  const { items, toggle, clear } = useShortlist();
  const [picked, setPicked] = useState<string[]>([]);
  const [copied, setCopied] = useState(false);

  if (!items.length) {
    return (
      <div className="grid place-items-center rounded-2xl border-2 border-dashed border-cyan-200 bg-white/60 p-10 text-center">
        <div>
          <p className="text-4xl" aria-hidden>
            ☆
          </p>
          <p className="mt-2 font-medium text-sky-900">Your shortlist is empty</p>
          <p className="text-sm text-sky-600">Tap ☆ Save on any result or profile to keep it here (stored only in this browser).</p>
          <Link href="/search" className="mt-4 inline-block rounded-full bg-gradient-to-r from-cyan-500 to-teal-500 px-5 py-2 text-sm font-semibold text-white">
            Start searching
          </Link>
        </div>
      </div>
    );
  }

  const valid = picked.filter((id) => items.some((i) => i.id === id));
  const compareIds = (valid.length >= 2 ? valid : items.slice(0, 3).map((i) => i.id)).slice(0, 3);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-cyan-100 bg-white p-3 shadow-sm">
        <Link
          href={`/compare?ids=${compareIds.join(',')}`}
          aria-disabled={items.length < 2}
          className={`rounded-full px-4 py-2 text-sm font-semibold text-white ${items.length < 2 ? 'pointer-events-none bg-sky-300' : 'bg-gradient-to-r from-cyan-500 to-teal-500'}`}
        >
          ⚖️ Compare {valid.length >= 2 ? `selected (${valid.length})` : `first ${Math.min(3, items.length)}`}
        </Link>
        <button
          type="button"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(`${window.location.origin}/compare?ids=${items.slice(0, 3).map((i) => i.id).join(',')}`);
              setCopied(true);
              setTimeout(() => setCopied(false), 2000);
            } catch {
              /* clipboard blocked */
            }
          }}
          className="rounded-full border border-cyan-200 bg-white px-4 py-2 text-sm font-semibold text-teal-800"
        >
          🔗 {copied ? 'Link copied' : 'Copy comparison link'}
        </button>
        <button type="button" onClick={clear} className="ml-auto text-sm text-sky-700 underline">
          Clear shortlist
        </button>
      </div>
      <p className="text-xs text-sky-600">Tick up to 3 to choose which to compare.</p>
      <ul className="grid gap-3 sm:grid-cols-2">
        {items.map((i) => {
          const isPicked = valid.includes(i.id);
          return (
            <li key={i.id} className={`flex items-start gap-3 rounded-xl border bg-white p-4 shadow-sm ${isPicked ? 'border-teal-400 ring-2 ring-cyan-100' : 'border-cyan-100'}`}>
              <input
                type="checkbox"
                checked={isPicked}
                disabled={!isPicked && valid.length >= 3}
                onChange={(e) => setPicked((p) => (e.target.checked ? [...p.filter((x) => x !== i.id), i.id] : p.filter((x) => x !== i.id)))}
                className="mt-1 accent-teal-600"
                aria-label={`Select ${i.name} for comparison`}
              />
              <div className="min-w-0 flex-1">
                <Link href={institutionHref(i.id, i.name)} className="font-semibold text-sky-950 hover:text-teal-700">
                  {i.name}
                </Link>
                <p className="truncate text-sm text-sky-600">{i.place}</p>
              </div>
              <button type="button" onClick={() => toggle(i)} className="text-sm text-sky-600 hover:text-red-700" aria-label={`Remove ${i.name}`}>
                ✕
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
