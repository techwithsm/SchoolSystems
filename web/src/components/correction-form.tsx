'use client';

import { useActionState, useState } from 'react';
import { submitCorrection, type CorrectionState } from '@/app/corrections/actions';

const initial: CorrectionState = { ok: false, message: null };

/** Collapsible "Suggest a correction" form on a profile. */
export function CorrectionForm({ institutionId, name }: { institutionId: string; name: string }) {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState(submitCorrection, initial);

  if (state.ok) {
    return <p className="rounded-lg bg-teal-50 p-3 text-sm text-teal-800">✅ {state.message}</p>;
  }
  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="text-sm font-medium text-teal-700 underline decoration-cyan-300 underline-offset-2">
        ✏️ Suggest a correction
      </button>
    );
  }
  const field =
    'mt-1 w-full rounded-lg border border-cyan-200 bg-white px-3 py-2 text-sm text-sky-950 outline-none focus:border-teal-400 focus:ring-2 focus:ring-cyan-100';
  return (
    <form action={action} className="space-y-3 rounded-xl border border-cyan-100 bg-sky-50/60 p-4">
      <p className="text-sm font-semibold text-sky-950">Suggest a correction for {name}</p>
      <input type="hidden" name="institution_id" value={institutionId} />
      {/* Honeypot: hidden from people, often filled in by bots. */}
      <input type="text" name="company" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />
      <label className="block text-sm">
        <span className="font-medium text-sky-800">What is wrong or missing?</span>
        <select name="field" className={field} defaultValue="other">
          <option value="name">Name</option>
          <option value="address">Address / location</option>
          <option value="phone">Phone</option>
          <option value="email">Email</option>
          <option value="website">Website</option>
          <option value="type">Type / category</option>
          <option value="other">Something else</option>
        </select>
      </label>
      <label className="block text-sm">
        <span className="font-medium text-sky-800">The correct information</span>
        <textarea name="suggestion" required minLength={3} maxLength={2000} rows={3} className={field} placeholder="e.g. The official website is https://…" />
      </label>
      <label className="block text-sm">
        <span className="font-medium text-sky-800">Your email (optional, only to ask you questions)</span>
        <input name="contact_email" type="email" maxLength={200} className={field} />
      </label>
      {state.message && !state.ok && <p role="alert" className="text-sm text-red-700">{state.message}</p>}
      <div className="flex gap-3">
        <button type="submit" disabled={pending} className="rounded-lg bg-teal-600 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-700 disabled:opacity-60">
          {pending ? 'Sending…' : 'Send suggestion'}
        </button>
        <button type="button" onClick={() => setOpen(false)} className="text-sm text-sky-700 underline">
          Cancel
        </button>
      </div>
    </form>
  );
}
