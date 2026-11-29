'use client';

import { useActionState, useState } from 'react';
import { CheckCircle2, PencilLine } from 'lucide-react';
import { submitCorrection, type CorrectionState } from '@/app/corrections/actions';

const initial: CorrectionState = { ok: false, message: null };

/** Collapsible "Suggest a correction" form on a profile. */
export function CorrectionForm({ institutionId, name }: { institutionId: string; name: string }) {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState(submitCorrection, initial);

  if (state.ok) {
    return <p role="status" className="flex items-start gap-2 rounded-lg bg-brand-50 p-3 text-sm text-brand-700"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />{state.message}</p>;
  }
  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="btn-secondary btn-sm">
        <PencilLine className="h-3.5 w-3.5" aria-hidden /> Suggest a correction
      </button>
    );
  }
  const field = 'input mt-1';
  return (
    <form action={action} className="space-y-3 rounded-lg border border-line bg-subtle p-4">
      <p className="text-sm font-semibold text-navy-900">Suggest a correction for {name}</p>
      <input type="hidden" name="institution_id" value={institutionId} />
      {/* Honeypot: hidden from people, often filled in by bots. */}
      <input type="text" name="company" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />
      <label className="block text-sm">
        <span className="font-medium text-ink">What is wrong or missing?</span>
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
        <span className="font-medium text-ink">The correct information</span>
        <textarea name="suggestion" required minLength={3} maxLength={2000} rows={3} className={field} placeholder="e.g. The official website is https://…" />
      </label>
      <label className="block text-sm">
        <span className="font-medium text-ink">Your email (optional, only to ask you questions)</span>
        <input name="contact_email" type="email" maxLength={200} className={field} />
      </label>
      {state.message && !state.ok && <p role="alert" className="text-sm text-red-700">{state.message}</p>}
      <div className="flex gap-3">
        <button type="submit" disabled={pending} className="btn-primary">
          {pending ? 'Sending…' : 'Send suggestion'}
        </button>
        <button type="button" onClick={() => setOpen(false)} className="btn-ghost">
          Cancel
        </button>
      </div>
    </form>
  );
}
