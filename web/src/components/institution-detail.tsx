import Link from 'next/link';
import {
  AlertTriangle,
  Building2,
  Check,
  CalendarDays,
  CircleDashed,
  ExternalLink,
  Globe,
  Landmark,
  Mail,
  MapPin,
  Minus,
  Navigation,
  Phone,
  ShieldCheck,
  Users,
} from 'lucide-react';
import type { InstitutionDetail, RelatedInstitution } from '@/lib/directory';
import { completeness, daysAgo, shortDate, sourceKind, SOURCE_KIND_LABEL, verificationLevel, VERIFICATION_LEVELS } from '@/lib/provenance';
import { institutionHref } from '@/lib/text';
import { CorrectionForm } from './correction-form';
import { InstitutionLogo } from './institution-logo';
import { MiniMap } from './map/mini-map';
import { ShareButtons } from './share-buttons';
import { ShortlistButton, TrackRecent } from './shortlist';
import { typeStyle } from './type-style';

const LOCALITY: Record<string, string> = { urban: 'Urban', suburban: 'Suburban', rural: 'Rural', remote: 'Remote' };

interface Props {
  d: InstitutionDetail;
  /** Builds the link that opens another institution. */
  hrefFor: (id: string, name?: string) => string;
  nearby?: RelatedInstitution[];
  similar?: RelatedInstitution[];
  /** Current time (ms), passed in so rendering stays pure. */
  now: number;
}

/** Full profile of one institution (/institutions/[id]). */
export function InstitutionDetailView({ d, hrefFor, nearby = [], similar = [], now }: Props) {
  const style = typeStyle(d.school_type_code);
  const place = [d.city ?? d.district, d.subdivision_name, d.country_name].filter(Boolean).join(', ');
  const address = [d.address_line, d.city, d.district, d.subdivision_name, d.postal_code, d.country_name].filter(Boolean).join(', ');
  const hasPoint = d.latitude !== null && d.longitude !== null;
  const directions = hasPoint
    ? `https://www.google.com/maps/dir/?api=1&destination=${d.latitude},${d.longitude}`
    : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${d.name}, ${place}`)}`;
  const saved = { id: d.id, name: d.name, place };
  const checked = daysAgo(d.checks?.website_checked_at, now);
  const kind = sourceKind(d.source?.source_type_code);
  const level = verificationLevel({
    verification_status: d.verification_status,
    sourceTypeCode: d.source?.source_type_code,
    hasSource: !!d.source,
    websiteStatus: d.checks?.website_status,
  });
  const levelInfo = VERIFICATION_LEVELS[level];
  const complete = completeness(d);

  const facts = [
    { icon: Building2, label: 'Type', value: d.local_type ?? d.school_type_label },
    { icon: Landmark, label: 'Management', value: d.management_label },
    { icon: CalendarDays, label: 'Established', value: d.year_established ? String(d.year_established) : null },
    {
      icon: Users,
      label: 'Students',
      value: d.enrollment !== null ? `${d.enrollment.toLocaleString('en')}${d.enrollment_year ? ` (${d.enrollment_year})` : ''}` : null,
    },
    { icon: MapPin, label: 'Area', value: d.locality_type_code ? LOCALITY[d.locality_type_code] : null },
  ].filter((f): f is { icon: typeof Building2; label: string; value: string } => !!f.value);

  const sections = [
    { id: 'overview', label: 'Overview' },
    { id: 'contact', label: 'Contact & location' },
    ...(d.affiliatedCount > 0 || d.affiliated_to_id ? [{ id: 'affiliations', label: 'Affiliations' }] : []),
    ...(nearby.length || similar.length ? [{ id: 'nearby', label: 'Nearby & similar' }] : []),
    { id: 'data', label: 'Data & sources' },
  ];

  return (
    <article>
      <TrackRecent item={saved} />

      {/* Header */}
      <header className="card overflow-hidden">
        <div className="h-1 bg-gradient-to-r from-navy-900 via-navy-800 to-brand-600" aria-hidden />
        <div className="p-5 sm:p-7">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
            <InstitutionLogo name={d.name} website={d.website} typeCode={d.school_type_code} size={72} />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="inline-flex items-center gap-1.5 rounded-md bg-subtle px-2 py-0.5 text-xs font-medium text-ink">
                  <span className={`h-2 w-2 rounded-full ${style.dot}`} aria-hidden />
                  {d.local_type ?? d.school_type_label}
                </span>
                {d.management_label && <span className="tag">{d.management_label}</span>}
                <LevelBadge tone={levelInfo.tone} label={levelInfo.label} title={levelInfo.definition} />
              </div>
              <h1 className="mt-2 text-2xl font-semibold leading-tight tracking-tight text-navy-900 sm:text-3xl">{d.name}</h1>
              {d.local_name && <p className="mt-1 text-muted">{d.local_name}</p>}
              {place && (
                <p className="mt-2 flex items-center gap-1.5 text-sm text-muted">
                  <MapPin className="h-4 w-4 shrink-0" aria-hidden />
                  {place}
                </p>
              )}
            </div>
          </div>

          <div className="mt-6 flex flex-wrap gap-2">
            {d.website && (
              <a href={d.website} target="_blank" rel="noopener noreferrer nofollow" className="btn-primary">
                <Globe className="h-4 w-4" aria-hidden /> Visit website
              </a>
            )}
            {d.phone && (
              <a href={`tel:${d.phone.replace(/[^+0-9]/g, '')}`} className="btn-secondary">
                <Phone className="h-4 w-4" aria-hidden /> Call
              </a>
            )}
            {d.email && (
              <a href={`mailto:${d.email}`} className="btn-secondary">
                <Mail className="h-4 w-4" aria-hidden /> Email
              </a>
            )}
            <a href={directions} target="_blank" rel="noopener noreferrer" className="btn-secondary">
              <Navigation className="h-4 w-4" aria-hidden /> Directions
            </a>
            <ShortlistButton item={saved} />
            <ShareButtons title={d.name} path={institutionHref(d.id, d.name)} />
          </div>
        </div>

        {/* In-page navigation */}
        <nav aria-label="Profile sections" className="panel-scroll overflow-x-auto border-t border-line px-3 sm:px-5">
          <ul className="flex gap-1 whitespace-nowrap text-sm">
            {sections.map((s) => (
              <li key={s.id}>
                <a href={`#${s.id}`} className="inline-block border-b-2 border-transparent px-2 py-3 font-medium text-muted hover:border-brand-600 hover:text-ink">
                  {s.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </header>

      <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0 space-y-5">
          {/* Overview */}
          <Section id="overview" title="Overview">
            <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {facts.map((f) => (
                <Fact key={f.label} icon={f.icon} label={f.label} value={f.value} />
              ))}
            </dl>
            <p className="mt-4 text-sm leading-relaxed text-muted">
              {d.name} is {article(d.local_type ?? d.school_type_label)}{' '}
              {(d.local_type ?? d.school_type_label).toLowerCase()}
              {place ? ` in ${place}` : ''}
              {d.year_established ? `, established in ${d.year_established}` : ''}
              {d.affiliated_to_name ? `, affiliated to ${d.affiliated_to_name}` : ''}.
              {' '}Programmes, fees, admissions and rankings are not yet available in our sources.
            </p>
          </Section>

          {/* Contact & location */}
          <Section id="contact" title="Contact & location">
            <div className={`grid gap-5 ${hasPoint ? 'md:grid-cols-2' : ''}`}>
              <dl className="space-y-3 text-sm">
                <Row icon={MapPin} label="Address">
                  {address ? (
                    <>
                      {address}
                      {d.checks?.address_source === 'website' && <span className="block text-xs text-muted">From the institution’s website</span>}
                    </>
                  ) : null}
                </Row>
                <Row icon={Phone} label="Phone">
                  {d.phone ? (
                    <>
                      <a href={`tel:${d.phone.replace(/[^+0-9]/g, '')}`} className="link">
                        {d.phone}
                      </a>
                      <FieldSource value={d.checks?.phone_source} />
                    </>
                  ) : null}
                </Row>
                <Row icon={Mail} label="Email">
                  {d.email ? (
                    <>
                      <a href={`mailto:${d.email}`} className="link break-all">
                        {d.email}
                      </a>
                      <FieldSource value={d.checks?.email_source} />
                    </>
                  ) : null}
                </Row>
                <Row icon={Globe} label="Website">
                  {d.website ? (
                    <>
                      <a href={d.website} target="_blank" rel="noopener noreferrer nofollow" className="link break-all">
                        {d.website.replace(/^https?:\/\//, '').replace(/\/$/, '')}
                      </a>
                      {checked && <span className="block text-xs text-muted">Link checked {checked}</span>}
                    </>
                  ) : null}
                </Row>
                {!d.phone && !d.email && !d.website && !address && <p className="text-muted">No contact details in our sources yet.</p>}
              </dl>
              {hasPoint ? (
                <MiniMap lat={d.latitude!} lng={d.longitude!} label={d.name} colour={style.hex} />
              ) : (
                <p className="flex items-center gap-2 border-t border-line pt-4 text-sm text-muted">
                  <MapPin className="h-4 w-4 shrink-0" aria-hidden />
                  No map location on record yet; Directions searches by name and address.
                </p>
              )}
            </div>
          </Section>

          {/* Affiliations */}
          {(d.affiliatedCount > 0 || d.affiliated_to_id) && (
            <Section id="affiliations" title="Affiliations">
              {d.affiliated_to_id && d.affiliated_to_name && (
                <p className="text-sm text-ink">
                  Affiliated to{' '}
                  <Link href={hrefFor(d.affiliated_to_id, d.affiliated_to_name)} className="link">
                    {d.affiliated_to_name}
                  </Link>
                </p>
              )}
              {d.affiliatedCount > 0 && (
                <div className={d.affiliated_to_id ? 'mt-4' : ''}>
                  <p className="mb-2 text-sm font-medium text-ink">
                    Affiliated colleges <span className="tag ml-1">{d.affiliatedCount.toLocaleString('en')}</span>
                  </p>
                  <ul className="panel-scroll max-h-80 divide-y divide-line overflow-auto rounded-lg border border-line">
                    {d.affiliatedColleges.map((c) => (
                      <li key={c.id}>
                        <Link href={hrefFor(c.id, c.name)} className="block px-3 py-2.5 text-sm hover:bg-subtle">
                          <span className="font-medium text-ink">{c.name}</span>
                          {c.district && <span className="text-muted"> · {c.district}</span>}
                        </Link>
                      </li>
                    ))}
                  </ul>
                  {d.affiliatedCount > d.affiliatedColleges.length && (
                    <p className="mt-1 text-xs text-muted">Showing the first {d.affiliatedColleges.length}.</p>
                  )}
                </div>
              )}
            </Section>
          )}

          {(nearby.length > 0 || similar.length > 0) && (
            <Section id="nearby" title="Nearby & similar">
              <div className="space-y-5">
                {nearby.length > 0 && <Related title="Closest institutions" items={nearby} hrefFor={hrefFor} showDistance />}
                {similar.length > 0 && <Related title={`Similar in ${d.subdivision_name ?? d.country_name}`} items={similar} hrefFor={hrefFor} />}
              </div>
            </Section>
          )}
        </div>

        {/* Sidebar: provenance and completeness */}
        <aside className="space-y-5" id="data" aria-label="Data and sources">
          <div className="card p-5">
            <h2 className="section-title text-base">Data & sources</h2>
            <dl className="mt-4 space-y-4 text-sm">
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wide text-muted">Source type</dt>
                <dd className="mt-1 font-medium text-ink">{d.source ? SOURCE_KIND_LABEL[kind].label : 'Not recorded'}</dd>
                {d.source && <dd className="mt-0.5 text-xs text-muted">{SOURCE_KIND_LABEL[kind].help}</dd>}
              </div>
              {d.source && (
                <div>
                  <dt className="text-xs font-semibold uppercase tracking-wide text-muted">Dataset</dt>
                  <dd className="mt-1 text-ink">
                    {d.source.url ? (
                      <a href={d.source.url} target="_blank" rel="noopener noreferrer" className="link inline-flex items-center gap-1">
                        {d.source.title} <ExternalLink className="h-3 w-3" aria-hidden />
                      </a>
                    ) : (
                      d.source.title
                    )}
                  </dd>
                  {d.source.publisher && <dd className="text-xs text-muted">{d.source.publisher}</dd>}
                  <dd className="text-xs text-muted">Retrieved {d.source.accessed_on}</dd>
                </div>
              )}
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wide text-muted">Verification</dt>
                <dd className="mt-1 font-medium text-ink">{levelInfo.label}</dd>
                <dd className="mt-0.5 text-xs text-muted">
                  {levelInfo.definition}
                  {level === 'official_verified' && d.last_verified ? ` Verified on ${shortDate(d.last_verified)}.` : ''}{' '}
                  <Link href="/methodology#verification" className="link">
                    How we verify
                  </Link>
                </dd>
              </div>
              {(d.checks?.created_at || d.checks?.updated_at) && (
                <div>
                  <dt className="text-xs font-semibold uppercase tracking-wide text-muted">Record history</dt>
                  {d.checks?.created_at && <dd className="mt-1 text-ink">First imported {shortDate(d.checks.created_at)}</dd>}
                  {d.checks?.updated_at && <dd className="text-ink">Last updated {shortDate(d.checks.updated_at)}</dd>}
                  {d.checks?.website_checked_at && <dd className="text-xs text-muted">Website last checked {shortDate(d.checks.website_checked_at)}</dd>}
                </div>
              )}
              {d.external_id && (
                <div>
                  <dt className="text-xs font-semibold uppercase tracking-wide text-muted">
                    {/wikidata/i.test(d.external_id_scheme ?? '') ? 'Wikidata ID' : 'Official ID'}
                  </dt>
                  <dd className="mt-1 font-mono text-xs text-ink">{`${d.external_id_scheme ?? ''} ${d.external_id}`.trim()}</dd>
                </div>
              )}
            </dl>
          </div>

          <div className="card p-5">
            <h2 className="section-title text-base">Profile completeness</h2>
            <p className="mt-1 text-sm text-muted">
              <span className="font-semibold text-ink">{complete.percent}%</span> of the key details, weighted by importance
            </p>
            <div
              className="mt-3 h-1.5 overflow-hidden rounded-full bg-subtle"
              role="progressbar"
              aria-valuenow={complete.percent}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Profile completeness"
            >
              <div className="h-full rounded-full bg-brand-600" style={{ width: `${complete.percent}%` }} />
            </div>
            <ul className="mt-4 space-y-1.5 text-sm">
              {complete.items.map((i) => (
                <li key={i.key} className={`flex items-center gap-2 ${i.ok ? 'text-ink' : 'text-muted'}`}>
                  {i.ok ? <Check className="h-3.5 w-3.5 text-brand-600" aria-hidden /> : <Minus className="h-3.5 w-3.5 text-slate-400" aria-hidden />}
                  {i.label}
                  <span className="sr-only">{i.ok ? ': available' : ': missing'}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="card p-5 text-sm">
            <h2 className="section-title text-base">Something wrong or missing?</h2>
            <p className="mt-1 text-muted">Suggestions are checked by our team before anything changes.</p>
            <div className="mt-3">
              <CorrectionForm institutionId={d.id} name={d.name} />
            </div>
          </div>
        </aside>
      </div>
    </article>
  );
}

function LevelBadge({ tone, label, title }: { tone: 'good' | 'neutral' | 'warn'; label: string; title: string }) {
  const cls =
    tone === 'good' ? 'bg-green-50 text-verified' : tone === 'warn' ? 'bg-amber-50 text-warning' : 'bg-subtle text-ink';
  const Icon = tone === 'good' ? ShieldCheck : tone === 'warn' ? AlertTriangle : CircleDashed;
  return (
    <span className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-medium ${cls}`} title={title}>
      <Icon className="h-3.5 w-3.5" aria-hidden /> {label}
    </span>
  );
}

function Section({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="card scroll-mt-24 p-5 sm:p-6">
      <h2 id={`${id}-title`} className="section-title mb-4">
        {title}
      </h2>
      {children}
    </section>
  );
}

function Fact({ icon: Icon, label, value }: { icon: React.ComponentType<{ className?: string }>; label: string; value: string | null | undefined }) {
  return (
    <div className="rounded-lg border border-line p-3">
      <dt className="flex items-center gap-1.5 text-xs font-medium text-muted">
        <Icon className="h-3.5 w-3.5" aria-hidden />
        {label}
      </dt>
      <dd className={`mt-1 text-sm font-semibold ${value ? 'text-ink' : 'font-normal text-muted'}`}>{value || 'Not available'}</dd>
    </div>
  );
}

function FieldSource({ value }: { value: string | null | undefined }) {
  if (value === 'website') return <span className="block text-xs text-muted">From the institution’s website</span>;
  if (value === 'source') return <span className="block text-xs text-muted">From the source dataset</span>;
  return null;
}

/** One label/value line; skipped when the value is unknown. */
function Row({ icon: Icon, label, children }: { icon: React.ComponentType<{ className?: string }>; label: string; children: React.ReactNode }) {
  if (children === null || children === undefined || children === '') return null;
  return (
    <div className="flex gap-3">
      <Icon className="mt-0.5 h-4 w-4 shrink-0 text-muted" aria-hidden />
      <div className="min-w-0">
        <dt className="text-xs font-medium text-muted">{label}</dt>
        <dd className="text-ink">{children}</dd>
      </div>
    </div>
  );
}

function Related({
  title,
  items,
  hrefFor,
  showDistance = false,
}: {
  title: string;
  items: RelatedInstitution[];
  hrefFor: Props['hrefFor'];
  showDistance?: boolean;
}) {
  return (
    <div>
      <h3 className="mb-2 text-sm font-semibold text-ink">{title}</h3>
      <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {items.map((r) => (
          <li key={r.id} className="min-w-0">
            <Link href={hrefFor(r.id, r.name)} className="flex items-center gap-3 rounded-lg border border-line p-3 text-sm transition hover:border-slate-300 hover:bg-subtle">
              <span className={`h-2 w-2 shrink-0 rounded-full ${typeStyle(r.school_type_code).dot}`} aria-hidden />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium text-ink">{r.name}</span>
                <span className="block truncate text-xs text-muted">
                  {[r.city, r.school_type_label, showDistance && r.distance_km != null ? `${r.distance_km < 1 ? '<1' : Math.round(r.distance_km)} km away` : null]
                    .filter(Boolean)
                    .join(' · ')}
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** 'a' or 'an' before a type label ('a university', 'an engineering school'). */
function article(label: string): string {
  return /^(uni|eu|one|use|usa)/i.test(label) ? 'a' : /^[aeiou]/i.test(label) ? 'an' : 'a';
}
