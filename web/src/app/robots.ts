import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/site';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: '*', allow: '/', disallow: ['/admin', '/login', '/api/', '/shortlist', '/compare'] }],
    sitemap: [`${SITE_URL}/sitemap.xml`, `${SITE_URL}/institutions/sitemap/0.xml`, `${SITE_URL}/institutions/sitemap/1.xml`],
    host: SITE_URL,
  };
}
