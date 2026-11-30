import { Suspense } from 'react';
import Link from 'next/link';
import { getAdminCheck } from '@/lib/auth';
import { createUserClient } from '@/lib/supabase/server';
import { listSourceInfo } from '@/lib/sync/registry';
import { resolveCorrectionAction, signOutAction } from './actions';
import { StatusBadge, SyncPanel } from './sync-panel';

// Server Actions on this page (the sync) may run for up to 5 minutes.
export const maxDuration = 300;

export const metadata = { title: 'Admin · School Systems Directory' };

export default function AdminPage() {
  return (
    <main className="mx-auto w-full max-w-3xl space-y-8 px-4 py-10">
      <header>
        <h1 className="text-2xl font-semibold">Admin</h1>
        <p className="text-zinc-600 dark:text-zinc-400">
          Fetch data from the configured sources and write it into Supabase.
        </p>
      </header>
      <Suspense fallback={<p className="text-zinc-500">Checking access…</p>}>
        <AdminArea />
      </Suspense>
    </main>
  );
}

/** Reads the session, so it streams in behind the Suspense boundary. */
async function AdminArea() {
  const check = await getAdminCheck();

  if (check.status === 'signed_out') {
    return (
      <p>
        Please{' '}
        <Link href="/login" className="font-medium text-brand-700 underline">
          sign in
        </Link>{' '}
        to use the admin area.
      </p>
    );
  }

  if (check.status === 'not_admin') {
    return (
      <div className="space-y-3">
        <p>
          You are signed in as <strong>{check.email}</strong>, but this account is not an admin.
        </p>
        <SignOut />
      </div>
    );
  }

  return (
    <div className="space-y-10">
      <div className="flex items-center justify-between text-sm text-zinc-600 dark:text-zinc-400">
        <span>Signed in as {check.email}</span>
        <SignOut />
      </div>
      <SyncPanel sources={listSourceInfo()} />
      <Corrections />
      <DataQuality />
      <Duplicates />
      <RecentRuns />
    </div>
  );
}

/** Suggestions sent by visitors ("Suggest a correction" on profiles). */
async function Corrections() {
  const supabase = await createUserClient();
  const { data, error } = await supabase
    .schema('edu')
    .from('corrections')
    .select('id, institution_id, field, suggestion, contact_email, created_at, schools(name)')
    .eq('status', 'new')
    .order('created_at', { ascending: false })
    .limit(50);
  if (error) {
    // Table not created yet (migration 12) or not readable: keep the page usable.
    return null;
  }
  const items = (data ?? []) as unknown as {
    id: string;
    institution_id: string;
    field: string;
    suggestion: string;
    contact_email: string | null;
    created_at: string;
    schools: { name: string } | null;
  }[];
  return (
    <section>
      <h2 className="mb-2 text-lg font-semibold">
        Suggested corrections <span className="text-sm font-normal text-zinc-500">({items.length} new)</span>
      </h2>
      {items.length === 0 ? (
        <p className="text-zinc-500">No new suggestions.</p>
      ) : (
        <ul className="space-y-2">
          {items.map((c) => (
            <li key={c.id} className="rounded-lg border border-zinc-200 bg-white p-3 text-sm">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <Link href={`/institutions/${c.institution_id}`} className="font-medium text-brand-700 underline" target="_blank">
                  {c.schools?.name ?? c.institution_id}
                </Link>
                <span className="text-xs text-zinc-500">
                  {c.field} · {new Date(c.created_at).toISOString().slice(0, 16).replace('T', ' ')}
                  {c.contact_email && ` · ${c.contact_email}`}
                </span>
              </div>
              <p className="mt-1 whitespace-pre-wrap text-zinc-800">{c.suggestion}</p>
              <div className="mt-2 flex gap-2">
                {(['applied', 'rejected'] as const).map((s) => (
                  <form key={s} action={resolveCorrectionAction}>
                    <input type="hidden" name="id" value={c.id} />
                    <input type="hidden" name="status" value={s} />
                    <button type="submit" className="rounded-md border border-zinc-300 px-2 py-0.5 text-xs hover:bg-zinc-50">
                      {s === 'applied' ? '✓ Mark applied' : '✕ Reject'}
                    </button>
                  </form>
                ))}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

async function RecentRuns() {
  const supabase = await createUserClient();
  const { data: runs, error } = await supabase
    .schema('core')
    .from('sync_runs')
    .select('id, source_keys, status, dry_run, started_at, finished_at, error')
    .order('started_at', { ascending: false })
    .limit(10);

  return (
    <section>
      <h2 className="mb-2 text-lg font-semibold">Recent runs</h2>
      {error && <p className="text-red-700">Could not load runs: {error.message}</p>}
      {!error && (runs ?? []).length === 0 && <p className="text-zinc-500">No syncs yet.</p>}
      {(runs ?? []).length > 0 && (
        <table className="w-full text-sm">
          <thead className="text-left text-zinc-500">
            <tr>
              <th className="py-1">Started (UTC)</th>
              <th>Sources</th>
              <th>Status</th>
              <th>Duration</th>
            </tr>
          </thead>
          <tbody>
            {runs!.map((r) => (
              <tr key={r.id} className="border-t border-zinc-100 align-top dark:border-zinc-800" title={r.error ?? ''}>
                <td className="py-1">{new Date(r.started_at).toISOString().slice(0, 16).replace('T', ' ')}</td>
                <td>{(r.source_keys as string[]).join(', ')}</td>
                <td>
                  <StatusBadge status={r.status} />
                  {r.dry_run && <span className="ml-1 text-xs text-zinc-500">preview</span>}
                </td>
                <td>
                  {r.finished_at
                    ? `${((new Date(r.finished_at).getTime() - new Date(r.started_at).getTime()) / 1000).toFixed(1)}s`
                    : '…'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}

function SignOut() {
  return (
    <form action={signOutAction}>
      <button type="submit" className="underline">
        Sign out
      </button>
    </form>
  );
}

/** Per-country data-quality figures (migration 15 view; hidden before it exists). */
async function DataQuality() {
  const supabase = await createUserClient();
  const { data, error } = await supabase.schema('edu').from('v_data_quality').select('*').order('institutions', { ascending: false });
  if (error || !data?.length) return null;
  const cols: [string, string][] = [
    ['institutions', 'Records'],
    ['missing_state', 'No state'],
    ['missing_location', 'No map location'],
    ['missing_website', 'No website'],
    ['website_unchecked', 'Website not checked yet'],
    ['broken_website', 'Website broken'],
    ['wrong_website', 'Website not theirs'],
    ['missing_contact', 'No phone or email'],
    ['stale', 'Not updated for 1 year'],
  ];
  return (
    <section>
      <h2 className="mb-2 text-lg font-semibold">Data quality by country</h2>
      <div className="overflow-x-auto rounded-lg border border-zinc-200">
        <table className="w-full min-w-[720px] text-xs">
          <thead className="bg-zinc-50 text-left text-zinc-500">
            <tr>
              <th className="px-2 py-1.5">Country</th>
              {cols.map(([, label]) => (
                <th key={label} className="px-2 py-1.5 text-right">
                  {label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.map((r: Record<string, number | string>) => (
              <tr key={String(r.country_iso2)} className="border-t border-zinc-100">
                <td className="px-2 py-1.5 font-medium">{String(r.country_iso2)}</td>
                {cols.map(([k]) => (
                  <td key={k} className="px-2 py-1.5 text-right tabular-nums">
                    {Number(r[k]).toLocaleString('en')}
                    {k !== 'institutions' && Number(r.institutions) > 0 && (
                      <span className="text-zinc-400"> ({Math.round((Number(r[k]) / Number(r.institutions)) * 100)}%)</span>
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

/** Possible duplicate records, for a person to review (nothing is merged automatically). */
async function Duplicates() {
  const supabase = await createUserClient();
  const { data, error } = await supabase
    .schema('edu')
    .from('v_duplicate_candidates')
    .select('reason, country_iso2, match_key, records, ids, names')
    .eq('reason', 'same name')
    .order('records', { ascending: false })
    .limit(40);
  if (error) return null;
  const items = (data ?? []) as { reason: string; country_iso2: string; match_key: string; records: number; ids: string[]; names: string[] }[];
  return (
    <section>
      <h2 className="mb-1 text-lg font-semibold">Possible duplicates</h2>
      <p className="mb-2 text-sm text-zinc-500">
        Same simplified name in the same country and state (largest groups first). Campuses of one institution often share a name: check before merging.
      </p>
      {items.length === 0 ? (
        <p className="text-zinc-500">No candidates.</p>
      ) : (
        <ul className="space-y-2 text-sm">
          {items.map((g) => (
            <li key={`${g.country_iso2}-${g.match_key}`} className="rounded-lg border border-zinc-200 bg-white p-3">
              <p className="text-xs text-zinc-500">
                {g.country_iso2} · {g.records} records
              </p>
              <ul className="mt-1 list-disc pl-5">
                {g.ids.slice(0, 6).map((id, i) => (
                  <li key={id}>
                    <Link href={`/institutions/${id}`} target="_blank" className="text-brand-700 underline">
                      {g.names[i]}
                    </Link>
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
