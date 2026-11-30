/**
 * Data provenance: where a record came from and how far it has been checked.
 * Labels describe the evidence we hold and never claim more than that.
 * The definitions are published on /methodology; keep the two in sync.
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
  open: { label: 'Open community data', help: 'From an open community dataset (for example Wikidata). Not an official register.' },
};

export function sourceKind(code: string | null | undefined): SourceKind {
  return (code && KIND[code]) || 'open';
}

// -----------------------------------------------------------------------------
// Verification levels (one per record)
// -----------------------------------------------------------------------------

export type VerificationLevel = 'official_verified' | 'source_verified' | 'community' | 'needs_review' | 'unverified';

export const VERIFICATION_LEVELS: Record<VerificationLevel, { label: string; definition: string; tone: 'good' | 'neutral' | 'warn' }> = {
  official_verified: {
    label: 'Officially verified',
    definition: 'A member of our team confirmed the record against the institution or a government source.',
    tone: 'good',
  },
  source_verified: {
    label: 'From an official source',
    definition: 'Imported from an identifiable government or international register; not independently confirmed by our team.',
    tone: 'neutral',
  },
  community: {
    label: 'Community sourced',
    definition: 'From an open community dataset such as Wikidata, or read from the institution’s website; not confirmed by our team.',
    tone: 'neutral',
  },
  needs_review: {
    label: 'Needs review',
    definition: 'Our automatic checks found a problem, for example the website on record no longer works or belongs to someone else.',
    tone: 'warn',
  },
  unverified: {
    label: 'Unverified',
    definition: 'We cannot trace the record to a source.',
    tone: 'warn',
  },
};

/** The record's level, from facts we store (review status, source type, check results). */
export function verificationLevel(r: {
  verification_status?: string | null;
  sourceTypeCode?: string | null;
  hasSource: boolean;
  websiteStatus?: string | null;
}): VerificationLevel {
  if (r.verification_status === 'verified') return 'official_verified';
  if (r.websiteStatus === 'broken' || r.websiteStatus === 'mismatch') return 'needs_review';
  if (!r.hasSource) return 'unverified';
  const kind = sourceKind(r.sourceTypeCode);
  return kind === 'official' || kind === 'international' ? 'source_verified' : 'community';
}

/** Kept for the cards: true only for records confirmed by a reviewer. */
export type ReviewState = 'verified' | 'awaiting';
export function reviewState(status: string | null | undefined): ReviewState {
  return status === 'verified' ? 'verified' : 'awaiting';
}

// -----------------------------------------------------------------------------
// Profile completeness (configurable rules)
// -----------------------------------------------------------------------------

export interface CompletenessInput {
  name: string | null;
  school_type_code: string | null;
  country_iso2: string | null;
  subdivision_code?: string | null;
  city?: string | null;
  district?: string | null;
  address_line?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  website?: string | null;
  phone?: string | null;
  email?: string | null;
  management_label?: string | null;
  year_established?: number | null;
}

/**
 * What a complete profile needs. Weights make the core facts count more than
 * nice-to-have ones, so a few optional fields never make a profile look complete.
 */
export const COMPLETENESS_RULES: { key: string; label: string; weight: number; has: (d: CompletenessInput) => boolean }[] = [
  { key: 'name', label: 'Name', weight: 1, has: (d) => !!d.name },
  { key: 'type', label: 'Institution type', weight: 1, has: (d) => !!d.school_type_code },
  { key: 'country', label: 'Country', weight: 1, has: (d) => !!d.country_iso2 },
  { key: 'region', label: 'State / province', weight: 2, has: (d) => !!d.subdivision_code },
  { key: 'place', label: 'City or district', weight: 1, has: (d) => !!(d.city || d.district) },
  { key: 'location', label: 'Street address or map location', weight: 2, has: (d) => !!d.address_line || (d.latitude != null && d.longitude != null) },
  { key: 'website', label: 'Official website (checked)', weight: 2, has: (d) => !!d.website },
  { key: 'management', label: 'Management type', weight: 1, has: (d) => !!d.management_label },
  { key: 'contact', label: 'Phone or email', weight: 1, has: (d) => !!(d.phone || d.email) },
  { key: 'year', label: 'Year established', weight: 1, has: (d) => !!d.year_established },
];

export function completeness(d: CompletenessInput) {
  const items = COMPLETENESS_RULES.map((r) => ({ key: r.key, label: r.label, weight: r.weight, ok: r.has(d) }));
  const total = items.reduce((n, i) => n + i.weight, 0);
  const got = items.reduce((n, i) => n + (i.ok ? i.weight : 0), 0);
  return { items, percent: Math.round((got / total) * 100), missing: items.filter((i) => !i.ok).map((i) => i.label) };
}

export function daysAgo(iso: string | null | undefined, now: number): string | null {
  if (!iso) return null;
  const t = new Date(iso).getTime();
  if (!Number.isFinite(t)) return null;
  const days = Math.floor((now - t) / 86_400_000);
  return days <= 0 ? 'today' : days === 1 ? 'yesterday' : `${days} days ago`;
}

/** "29 Nov 2026" (UTC, no time zone surprises). */
export function shortDate(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
}
