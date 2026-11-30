'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Bookmark, Check, GitCompareArrows, Link2, StickyNote, X } from 'lucide-react';
import { useShortlist } from '@/components/shortlist';
import { institutionHref } from '@/lib/text';

/** The visitor's saved institutions: pick up to 3 to compare, share, or remove. */
export function ShortlistView() {
  const { items, toggle, clear } = useShortlist();
  const [picked, setPicked] = useState<string[]>([]);
  const [copied, setCopied] = useState(false);

  if (!items.length) {
    return (
      <div className="grid place-items-center rounded-xl border border-dashed border-line bg-white p-10 text-center">
        <div className="flex flex-col items-center">
          <span className="grid h-12 w-12 place-items-center rounded-full bg-brand-50 text-brand-700">
            <Bookmark className="h-6 w-6" aria-hidden />
          </span>
          <p className="mt-2 font-medium text-navy-900">Your shortlist is empty</p>
          <p className="text-sm text-muted">Use the bookmark button on any result or profile to keep it here (stored only in this browser).</p>
          <Link href="/search" className="btn-primary mt-4">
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
      <div className="flex flex-wrap items-center gap-2 card p-3">
        <Link
          href={`/compare?ids=${compareIds.join(',')}`}
          aria-disabled={items.length < 2}
          className={`btn-accent ${items.length < 2 ? 'pointer-events-none opacity-50' : ''}`}
        >
          <GitCompareArrows className="h-4 w-4" aria-hidden /> Compare {valid.length >= 2 ? `selected (${valid.length})` : `first ${Math.min(3, items.length)}`}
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
          className="btn-secondary"
        >
          {copied ? <Check className="h-4 w-4" aria-hidden /> : <Link2 className="h-4 w-4" aria-hidden />} {copied ? 'Link copied' : 'Copy comparison link'}
        </button>
        <button type="button" onClick={clear} className="btn-ghost ml-auto">
          Clear shortlist
        </button>
      </div>
      <p className="text-xs text-muted">Tick up to 3 to choose which to compare.</p>
      <ul className="grid gap-3 sm:grid-cols-2">
        {items.map((i) => {
          const isPicked = valid.includes(i.id);
          return (
            <li key={i.id} className={`flex items-start gap-3 rounded-xl border bg-white p-4 shadow-[var(--shadow-card)] ${isPicked ? 'border-brand-600 ring-1 ring-brand-600' : 'border-line'}`}>
              <input
                type="checkbox"
                checked={isPicked}
                disabled={!isPicked && valid.length >= 3}
                onChange={(e) => setPicked((p) => (e.target.checked ? [...p.filter((x) => x !== i.id), i.id] : p.filter((x) => x !== i.id)))}
                className="mt-1 accent-brand-600"
                aria-label={`Select ${i.name} for comparison`}
              />
              <div className="min-w-0 flex-1">
                <Link href={institutionHref(i.id, i.name)} className="font-semibold text-navy-900 hover:text-brand-700">
                  {i.name}
                </Link>
                <p className="truncate text-sm text-muted">{i.place}</p>
                <NoteField id={i.id} name={i.name} />
              </div>
              <button type="button" onClick={() => toggle(i)} className="rounded-md p-1 text-muted hover:bg-subtle hover:text-red-700" aria-label={`Remove ${i.name}`}>
                <X className="h-4 w-4" aria-hidden />
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

const NOTES_KEY = 'ssd.notes.v1';

function readNotes(): Record<string, string> {
  try {
    const v = JSON.parse(localStorage.getItem(NOTES_KEY) ?? '{}');
    return v && typeof v === 'object' ? v : {};
  } catch {
    return {};
  }
}

/** A private note on a saved institution (this browser only, like the shortlist). */
function NoteField({ id, name }: { id: string; name: string }) {
  const [note, setNote] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setNote(readNotes()[id] ?? ''), 0);
    return () => clearTimeout(t);
  }, [id]);
  const save = (v: string) => {
    setNote(v);
    try {
      const all = readNotes();
      if (v.trim()) all[id] = v.slice(0, 500);
      else delete all[id];
      localStorage.setItem(NOTES_KEY, JSON.stringify(all));
    } catch {
      /* storage unavailable */
    }
  };
  if (note === null) return null;
  if (!open && !note)
    return (
      <button type="button" onClick={() => setOpen(true)} className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-brand-700 hover:underline">
        <StickyNote className="h-3.5 w-3.5" aria-hidden /> Add a note
      </button>
    );
  return (
    <div className="mt-2">
      <label htmlFor={`note-${id}`} className="sr-only">
        Note about {name}
      </label>
      <textarea
        id={`note-${id}`}
        defaultValue={note}
        onBlur={(e) => save(e.currentTarget.value)}
        maxLength={500}
        rows={2}
        placeholder="e.g. Visit in March, ask about hostel"
        className="input text-xs"
        autoFocus={open && !note}
      />
    </div>
  );
}
