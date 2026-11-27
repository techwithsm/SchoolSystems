'use server';

import { isUuid } from '@/lib/directory';
import { createServiceClient } from '@/lib/supabase/admin';

export type CorrectionState = { ok: boolean; message: string | null };

const FIELDS = new Set(['name', 'address', 'phone', 'email', 'website', 'type', 'other']);

/**
 * "Suggest a correction" from a public profile. Validated here, stored with
 * the service role into edu.corrections (not publicly readable); admins
 * review them on /admin. A hidden "company" field catches simple bots.
 */
export async function submitCorrection(_prev: CorrectionState, form: FormData): Promise<CorrectionState> {
  if (String(form.get('company') ?? '')) return { ok: true, message: 'Thank you!' }; // honeypot filled: a bot

  const institutionId = String(form.get('institution_id') ?? '');
  const field = String(form.get('field') ?? '');
  const suggestion = String(form.get('suggestion') ?? '').trim();
  const contact = String(form.get('contact_email') ?? '').trim().toLowerCase();

  if (!isUuid(institutionId) || !FIELDS.has(field)) return { ok: false, message: 'Something went wrong. Please reload the page.' };
  if (suggestion.length < 3) return { ok: false, message: 'Please describe what should change.' };
  if (suggestion.length > 2000) return { ok: false, message: 'Please keep it under 2,000 characters.' };
  if (contact && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(contact)) return { ok: false, message: 'That email address does not look right.' };

  const db = createServiceClient();
  // Light abuse limit: at most 5 suggestions per institution per day.
  const since = new Date(Date.now() - 86_400_000).toISOString();
  const { count, error: countError } = await db
    .schema('edu')
    .from('corrections')
    .select('id', { count: 'exact', head: true })
    .eq('institution_id', institutionId)
    .gte('created_at', since);
  if (countError) {
    console.error('[corrections]', countError.message);
    return { ok: false, message: 'Suggestions are not available yet. Please try again later.' };
  }
  if ((count ?? 0) >= 5) return { ok: true, message: 'Thank you! We already have suggestions for this listing and will review them.' };

  const { error } = await db.schema('edu').from('corrections').insert({
    institution_id: institutionId,
    field,
    suggestion,
    contact_email: contact || null,
  });
  if (error) {
    console.error('[corrections]', error.message);
    return { ok: false, message: 'Sorry, we could not save your suggestion right now.' };
  }
  return { ok: true, message: 'Thank you! Our team will review your suggestion.' };
}
