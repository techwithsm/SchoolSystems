import type { MetadataRoute } from 'next';
import { getCountryOverviews } from '@/lib/directory';
import { SITE_URL } from '@/lib/site';

/** Main pages and one page per published country. Institutions: /institutions/sitemap/<n>.xml */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const pages: MetadataRoute.Sitemap = [
    { url: `${SITE_URL}/`, changeFrequency: 'daily', priority: 1 },
    { url: `${SITE_URL}/search`, changeFrequency: 'daily', priority: 0.8 },
    { url: `${SITE_URL}/countries`, changeFrequency: 'weekly', priority: 0.8 },
    { url: `${SITE_URL}/education-systems`, changeFrequency: 'weekly', priority: 0.7 },
    { url: `${SITE_URL}/methodology`, changeFrequency: 'monthly', priority: 0.5 },
  ];
  try {
    const countries = await getCountryOverviews();
    for (const c of countries) {
      pages.push({ url: `${SITE_URL}/countries/${c.iso2.toLowerCase()}`, changeFrequency: 'weekly', priority: 0.7 });
    }
  } catch (err) {
    console.error('[sitemap]', err);
  }
  return pages;
}
