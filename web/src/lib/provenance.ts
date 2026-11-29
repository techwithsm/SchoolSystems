/**
 * Data provenance: where a record came from and how far it has been checked.
 * Labels describe the evidence we hold and never claim more than that.
 */
export type SourceKind = 'official' | 'international' | 'institution' | 'open';

const KIND: Record<string, SourceKind> = {
  ministry: 'official',
  statistics_office: 'official',
  curriculum_body: 'official',
  unesco: 'international',
  oecd: 'international',
  world_bank: 'international',
  eurydice: 'international',
  school_website: 'institution',
  other: 'open',
};

export const SOURCE_KIND_LABEL: Record<SourceKind, { label: string; help: string }> = {
  official: { label: 'Official government data', help: 'Published by a ministry, statistics office or official education body.' },
  international: { label: 'International organisation', help: 'Published by an international body such as UNESCO or the World Bank.' },
  institution: { label: "Institution's own website", help: 'Taken from the institution’s own website.' },
  open: { label: 'Open third-party data', help: 'From an open community dataset (for example Wikidata). Not an official register.' },
};

export function sourceKind(code: string | null | undefined): SourceKind {
  return (code && KIND[code]) || 'open';
}

export type ReviewState = 'verified' | 'awaiting';

/** 'verified' only when the record carries the verified status set by a reviewer. */
export function reviewState(status: string | null | undefined): ReviewState {
  return status === 'verified' ? 'verified' : 'awaiting';
}

export function daysAgo(iso: string | null | undefined, now: number): string | null {
  if (!iso) return null;
  const t = new Date(iso).getTime();
  if (!Number.isFinite(t)) return null;
  const days = Math.floor((now - t) / 86_400_000);
  return days <= 0 ? 'today' : days === 1 ? 'yesterday' : `${days} days ago`;
}
