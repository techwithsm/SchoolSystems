import { Suspense } from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, permanentRedirect } from 'next/navigation';
import { connection } from 'next/server';
import { InstitutionDetailView } from '@/components/institution-detail';
import { SkeletonPanel } from '@/components/skeletons';
import { getInstitution, getNearby, getSimilar, isUuid } from '@/lib/directory';
import { SITE_NAME, SITE_URL } from '@/lib/site';
import { institutionHref, slugify } from '@/lib/text';

const requestTime = () => Date.now();

type Params = PageProps<'/institutions/[id]/[[...slug]]'>['params'];

/** Title, description and canonical (readable) URL for search engines and link previews. */
export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { id } = await params;
  if (!isUuid(id)) return { title: 'Institution not found' };
  const d = await getInstitution(id).catch(() => null);
  if (!d) return { title: 'Institution not found' };
  const place = [d.city ?? d.district, d.subdivision_name, d.country_name].filter(Boolean).join(', ');
  const description = [
    `${d.name} is a ${(d.local_type ?? d.school_type_label).toLowerCase()} in ${place}.`,
    d.year_established ? `Established ${d.year_established}.` : '',
    d.management_label ? `${d.management_label}.` : '',
    'Address, contact details, map and nearby institutions.',
  ]
    .filter(Boolean)
    .join(' ');
  const url = `${SITE_URL}${institutionHref(d.id, d.name)}`;
  return {
    title: `${d.name} – ${place}`,
    description,
    alternates: { canonical: url },
    openGraph: { title: d.name, description, url, siteName: SITE_NAME, type: 'website' },
  };
}

/** Stand-alone page for one institution (shareable, indexable). */
export default function InstitutionPage({ params }: { params: Params }) {
  return (
    <main className="mx-auto w-full max-w-6xl space-y-4 px-4 py-6 sm:py-8">
      <Suspense fallback={<SkeletonPanel />}>
        <Detail params={params} />
      </Suspense>
    </main>
  );
}

async function Detail({ params }: { params: Params }) {
  const { id, slug } = await params;
  await connection();
  if (!isUuid(id)) notFound();
  const d = await getInstitution(id);
  if (!d) notFound();

  // One canonical address per institution: /institutions/<id>/<name-slug>.
  const wanted = slugify(d.name);
  if (wanted && (slug?.length !== 1 || slug[0] !== wanted)) permanentRedirect(institutionHref(d.id, d.name));

  const [nearby, similar] = await Promise.all([getNearby(d.id), getSimilar(d)]);
  // Rendered per request (after connection()), so the clock can be read here.
  const now = requestTime();

  // Structured data (schema.org) so search engines understand the page.
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': d.school_type_code.startsWith('higher_ed') ? 'CollegeOrUniversity' : 'EducationalOrganization',
    name: d.name,
    url: d.website ?? undefined,
    telephone: d.phone ?? undefined,
    email: d.email ?? undefined,
    foundingDate: d.year_established ? String(d.year_established) : undefined,
    address: {
      '@type': 'PostalAddress',
      streetAddress: d.address_line ?? undefined,
      addressLocality: d.city ?? d.district ?? undefined,
      addressRegion: d.subdivision_name ?? undefined,
      postalCode: d.postal_code ?? undefined,
      addressCountry: d.country_iso2,
    },
    geo: d.latitude !== null && d.longitude !== null ? { '@type': 'GeoCoordinates', latitude: d.latitude, longitude: d.longitude } : undefined,
    parentOrganization: d.affiliated_to_name ? { '@type': 'CollegeOrUniversity', name: d.affiliated_to_name } : undefined,
  };

  return (
    <>
      <script
        type="application/ld+json"
        // JSON.stringify output with '<' escaped cannot break out of the script tag.
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }}
      />
      <nav aria-label="Breadcrumb" className="text-sm text-muted">
        <ol className="flex flex-wrap items-center gap-1.5">
          <li>
            <Link href="/search" className="hover:text-ink hover:underline">
              Discover
            </Link>
          </li>
          <li aria-hidden>/</li>
          <li>
            <Link href={`/countries/${d.country_iso2.toLowerCase()}`} className="hover:text-ink hover:underline">
              {d.country_name}
            </Link>
          </li>
          {d.subdivision_name && d.subdivision_code && (
            <>
              <li aria-hidden>/</li>
              <li>
                <Link href={`/search?country=${d.country_iso2}&state=${d.subdivision_code}`} className="hover:text-ink hover:underline">
                  {d.subdivision_name}
                </Link>
              </li>
            </>
          )}
          {(d.city ?? d.district) && (
            <>
              <li aria-hidden>/</li>
              <li>
                <Link
                  href={`/search?country=${d.country_iso2}${d.subdivision_code ? `&state=${d.subdivision_code}` : ''}&place=${encodeURIComponent((d.city ?? d.district)!)}`}
                  className="hover:text-ink hover:underline"
                >
                  {d.city ?? d.district}
                </Link>
              </li>
            </>
          )}
        </ol>
      </nav>
      <InstitutionDetailView d={d} nearby={nearby} similar={similar} now={now} hrefFor={(other, name) => institutionHref(other, name)} />
    </>
  );
}
