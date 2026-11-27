import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/site';
import { generateSitemaps } from './institutions/sitemap';

/** Lists exactly the sitemaps that exist (one institutions file per 45,000). */
export default async function robots(): Promise<MetadataRoute.Robots> {
  const parts = await generateSitemaps();
  return {
    rules: [{ userAgent: '*', allow: '/', disallow: ['/admin', '/login', '/api/', '/shortlist', '/compare'] }],
    sitemap: [`${SITE_URL}/sitemap.xml`, ...parts.map(({ id }) => `${SITE_URL}/institutions/sitemap/${id}.xml`)],
    host: SITE_URL,
  };
}
