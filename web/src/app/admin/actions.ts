'use server';

import { refresh, updateTag } from 'next/cache';
import { DIRECTORY_CACHE_TAG } from '@/lib/directory';
import { redirect } from 'next/navigation';
import { requireAdmin } from '@/lib/auth';
import { createServiceClient } from '@/lib/supabase/admin';
import { createUserClient } from '@/lib/supabase/server';
import { SYNC_SOURCES } from '@/lib/sync/registry';
import { runSync } from '@/lib/sync/runner';
import type { SyncRunSummary } from '@/lib/sync/types';

export type SyncActionState = { summary: SyncRunSummary | null; error: string | null };

/**
 * "Sync data" button. Re-checks admin access on every call (a Server Action
 * is a public POST endpoint), validates the requested sources, runs the sync.
 */
export async function runSyncAction(_prev: SyncActionState, formData: FormData): Promise<SyncActionState> {
  let admin;
  try {
    admin = await requireAdmin();
  } catch {
    return { summary: null, error: 'You must be signed in as an admin to sync data.' };
  }

  const validKeys = new Set(SYNC_SOURCES.map((s) => s.key));
  const keys = formData.getAll('source').map(String).filter((k) => validKeys.has(k));
  if (keys.length === 0) return { summary: null, error: 'Select at least one source.' };

  // The "Preview changes" button submits mode=preview.
  const dryRun = formData.get('mode') === 'preview';

  // The admin page may run for 300s (maxDuration); keep 30s to save results.
  const deadlineMs = Date.now() + 270_000;

  try {
    const summary = await runSync({ sourceKeys: keys, triggeredBy: admin.userId, dryRun, deadlineMs });
    if (!dryRun) updateTag(DIRECTORY_CACHE_TAG); // public search filters show the new data
    refresh(); // re-render the page so "Recent runs" shows this run
    return { summary, error: summary.runId ? null : (summary.error ?? 'Sync could not start.') };
  } catch (err) {
    console.error('[sync] unexpected error', err);
    return { summary: null, error: 'Sync failed unexpectedly. Check the server logs.' };
  }
}

/** Marks a visitor's correction as applied or rejected (admins only). */
export async function resolveCorrectionAction(formData: FormData): Promise<void> {
  await requireAdmin();
  const id = String(formData.get('id') ?? '');
  const status = String(formData.get('status') ?? '');
  if (!/^[0-9a-f-]{36}$/i.test(id) || !['applied', 'rejected'].includes(status)) return;
  const db = createServiceClient();
  await db.schema('edu').from('corrections').update({ status, resolved_at: new Date().toISOString() }).eq('id', id);
  refresh();
}

export async function signOutAction(): Promise<void> {
  const supabase = await createUserClient();
  await supabase.auth.signOut();
  redirect('/login');
}
