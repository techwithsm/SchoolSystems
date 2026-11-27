import Link from 'next/link';
import type { InstitutionDetail, RelatedInstitution } from '@/lib/directory';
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
  /** Builds the link that selects another institution (panel) or opens its page. */
  hrefFor: (id: string, name?: string) => string;
  /** Panel only: link that closes the panel. */
  closeHref?: string;
  nearby?: RelatedInstitution[];
  similar?: RelatedInstitution[];
  /** Full page shows everything; the side panel is more compact. */
  variant?: 'page' | 'panel';
}

function daysAgo(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000);
  return days <= 0 ? 'today' : days === 1 ? 'yesterday' : `${days} days ago`;
}

/** Full information about one institution: side panel and /institutions/[id]. */
export function InstitutionDetailView({ d, hrefFor, closeHref, nearby = [], similar = [], variant = 'page' }: Props) {
  const style = typeStyle(d.school_type_code);
  const place = [d.city ?? d.district, d.subdivision_name, d.country_name].filter(Boolean).join(', ');
  const address = [d.address_line, d.city, d.district, d.subdivision_name, d.postal_code, d.country_name].filter(Boolean).join(', ');
  const hasPoint = d.latitude !== null && d.longitude !== null;
  const directions = hasPoint
    ? `https://www.google.com/maps/dir/?api=1&destination=${d.latitude},${d.longitude}`
    : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${d.name}, ${place}`)}`;
  const saved = { id: d.id, name: d.name, place };
  const checked = daysAgo(d.checks?.website_checked_at);

  return (
    <article className="overflow-hidden rounded-2xl border border-cyan-100 bg-white shadow-sm">
      <TrackRecent item={saved} />
      <div className={`h-1.5 ${style.accent}`} aria-hidden />
      <header className="relative bg-gradient-to-br from-sky-100 via-cyan-50 to-teal-100 px-5 pb-5 pt-4">
        {closeHref && (
          <Link
            href={closeHref}
            scroll={false}
            aria-label="Close details"
            className="absolute right-3 top-3 grid h-8 w-8 place-items-center rounded-full text-lg text-sky-800 hover:bg-white/70"
          >
            ×
          </Link>
        )}
        <div className="flex items-start gap-4 pr-8">
          <InstitutionLogo name={d.name} website={d.website} typeCode={d.school_type_code} size={variant === 'page' ? 64 : 52} />
          <div className="min-w-0">
            <div className="flex flex-wrap gap-1.5">
              <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${style.badge}`}>
                {style.icon} {d.school_type_label}
              </span>
              {d.verification_status === 'verified' && (
                <span className="inline-block rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">✓ Verified</span>
              )}
            </div>
            <h2 className={`mt-2 font-semibold leading-tight text-sky-950 ${variant === 'page' ? 'text-3xl' : 'text-2xl'}`}>{d.name}</h2>
            {d.local_name && <p className="mt-1 text-sky-800">{d.local_name}</p>}
            {place && <p className="mt-1 text-sm text-sky-700">📍 {place}</p>}
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          {d.website && (
            <a href={d.website} target="_blank" rel="noopener noreferrer nofollow" className={actionClass}>
              🌐 Website
            </a>
          )}
          {d.phone && (
            <a href={`tel:${d.phone.replace(/[^+0-9]/g, '')}`} className={actionClass}>
              📞 Call
            </a>
          )}
          {d.email && (
            <a href={`mailto:${d.email}`} className={actionClass}>
              ✉️ Email
            </a>
          )}
          <a href={directions} target="_blank" rel="noopener noreferrer" className={actionClass}>
            🧭 Directions
          </a>
          <ShortlistButton item={saved} />
          <ShareButtons title={d.name} path={institutionHref(d.id, d.name)} />
        </div>
      </header>

      <div className="space-y-6 px-5 py-5">
        {/* Key facts */}
        <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Fact label="Type" value={d.local_type ?? d.school_type_label} />
          <Fact label="Management" value={d.management_label} />
          <Fact label="Established" value={d.year_established ? String(d.year_established) : null} />
          <Fact
            label={d.enrollment !== null ? 'Students' : 'Area'}
            value={
              d.enrollment !== null
                ? `${d.enrollment.toLocaleString('en')}${d.enrollment_year ? ` (${d.enrollment_year})` : ''}`
                : d.locality_type_code
                  ? LOCALITY[d.locality_type_code]
                  : null
            }
          />
        </dl>

        {hasPoint && <MiniMap lat={d.latitude!} lng={d.longitude!} label={d.name} colour={style.hex} />}

        <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-[max-content_1fr]">
          <Row label="Address">{address || null}</Row>
          <Row label="Affiliated to">
            {d.affiliated_to_id && d.affiliated_to_name ? (
              <Link href={hrefFor(d.affiliated_to_id, d.affiliated_to_name)} scroll={false} className={linkClass}>
                {d.affiliated_to_name}
              </Link>
            ) : null}
          </Row>
          <Row label="Phone">
            {d.phone ? (
              <>
                {d.phone}
                {d.checks?.phone_source === 'website' && <Note>from the official website</Note>}
              </>
            ) : null}
          </Row>
          <Row label="Email">
            {d.email ? (
              <>
                {d.email}
                {d.checks?.email_source === 'website' && <Note>from the official website</Note>}
              </>
            ) : null}
          </Row>
          <Row label="Website">
            {d.website ? (
              <>
                <a href={d.website} target="_blank" rel="noopener noreferrer nofollow" className={`${linkClass} break-all`}>
                  {d.website.replace(/^https?:\/\//, '').replace(/\/$/, '')}
                </a>
                {checked && <Note>✓ checked {checked}</Note>}
              </>
            ) : null}
          </Row>
          <Row label="Official ID">{d.external_id ? `${d.external_id_scheme ?? ''} ${d.external_id}`.trim() : null}</Row>
        </dl>

        {d.affiliatedCount > 0 && (
          <section>
            <h3 className="mb-2 font-semibold text-sky-950">
              Affiliated colleges <Pill>{d.affiliatedCount.toLocaleString('en')}</Pill>
            </h3>
            <ul className="max-h-72 divide-y divide-cyan-50 overflow-auto rounded-lg border border-cyan-100 panel-scroll">
              {d.affiliatedColleges.map((c) => (
                <li key={c.id}>
                  <Link href={hrefFor(c.id, c.name)} scroll={false} className="block px-3 py-2 text-sm hover:bg-cyan-50">
                    <span className="text-sky-900">{c.name}</span>
                    {c.district && <span className="text-sky-600"> · {c.district}</span>}
                  </Link>
                </li>
              ))}
            </ul>
            {d.affiliatedCount > d.affiliatedColleges.length && (
              <p className="mt-1 text-xs text-sky-600">Showing the first {d.affiliatedColleges.length}.</p>
            )}
          </section>
        )}

        {nearby.length > 0 && <Related title="Nearby" items={nearby} hrefFor={hrefFor} showDistance />}
        {similar.length > 0 && <Related title={`Similar in ${d.subdivision_name ?? d.country_name}`} items={similar} hrefFor={hrefFor} />}

        <footer className="space-y-2 rounded-lg bg-sky-50 p-3 text-xs text-sky-700">
          {d.source && (
            <p>
              Source:{' '}
              {d.source.url ? (
                <a href={d.source.url} target="_blank" rel="noopener noreferrer" className={linkClass}>
                  {d.source.title}
                </a>
              ) : (
                d.source.title
              )}
              {d.source.publisher && `, ${d.source.publisher}`} (accessed {d.source.accessed_on}).
            </p>
          )}
          {d.verification_status !== 'verified' && <p>Imported from official or open data; not yet reviewed by our team.</p>}
          <p>Fields not shown are not available in the source data.</p>
          <CorrectionForm institutionId={d.id} name={d.name} />
        </footer>
      </div>
    </article>
  );
}

const actionClass =
  'inline-flex items-center gap-1 rounded-full border border-cyan-200 bg-white/80 px-3 py-1 text-sm font-medium text-teal-800 shadow-sm hover:border-teal-400 hover:bg-white';
const linkClass = 'text-teal-700 underline decoration-cyan-300 underline-offset-2 hover:text-teal-900';

function Fact({ label, value }: { label: string; value: string | null | undefined }) {
  return (
    <div className="rounded-xl border border-cyan-100 bg-sky-50/60 p-3">
      <dt className="text-[11px] font-semibold uppercase tracking-wide text-sky-600">{label}</dt>
      <dd className="mt-0.5 text-sm font-semibold text-sky-950">{value || '—'}</dd>
    </div>
  );
}

function Pill({ children }: { children: React.ReactNode }) {
  return <span className="rounded-full bg-cyan-100 px-2 py-0.5 text-xs font-medium text-cyan-800">{children}</span>;
}

function Note({ children }: { children: React.ReactNode }) {
  return <span className="ml-2 text-xs text-teal-700">{children}</span>;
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
    <section>
      <h3 className="mb-2 font-semibold text-sky-950">{title}</h3>
      <ul className="grid gap-2 sm:grid-cols-2">
        {items.map((r) => (
          <li key={r.id}>
            <Link href={hrefFor(r.id, r.name)} scroll={false} className="flex items-center gap-2 rounded-lg border border-cyan-100 p-2 text-sm hover:border-cyan-300 hover:bg-cyan-50">
              <span aria-hidden>{typeStyle(r.school_type_code).icon}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium text-sky-950">{r.name}</span>
                <span className="block truncate text-xs text-sky-600">
                  {[r.city, showDistance && r.distance_km != null ? `${r.distance_km < 1 ? '<1' : Math.round(r.distance_km)} km away` : null]
                    .filter(Boolean)
                    .join(' · ')}
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** One label/value line; skipped when the value is unknown. */
function Row({ label, children }: { label: string; children: React.ReactNode }) {
  if (children === null || children === undefined || children === '') return null;
  return (
    <>
      <dt className="font-medium text-sky-600">{label}</dt>
      <dd className="text-sky-950">{children}</dd>
    </>
  );
}
