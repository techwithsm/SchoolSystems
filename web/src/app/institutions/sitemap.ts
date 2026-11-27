import type { MetadataRoute } from 'next';
import { createPublicClient } from '@/lib/supabase/public';
import { SITE_URL } from '@/lib/site';
import { institutionHref } from '@/lib/text';

/** Google accepts up to 50,000 URLs per sitemap; stay below it. */
const PER_SITEMAP = 45_000;
const PAGE = 1000;

/** One sitemap file per 45,000 institutions: /institutions/sitemap/0.xml, /1.xml, ... */
export async function generateSitemaps() {
  try {
    const { count } = await createPublicClient().schema('edu').from('v_institutions').select('id', { count: 'exact', head: true });
    const n = Math.max(1, Math.ceil((count ?? 0) / PER_SITEMAP));
    return Array.from({ length: n }, (_, id) => ({ id }));
  } catch {
    return [{ id: 0 }];
  }
}

export default async function sitemap(props: { id: Promise<string> }): Promise<MetadataRoute.Sitemap> {
  const id = Number(await props.id) || 0;
  const db = createPublicClient();
  const urls: MetadataRoute.Sitemap = [];
  try {
    for (let from = id * PER_SITEMAP; from < (id + 1) * PER_SITEMAP; from += PAGE) {
      const { data, error } = await db
        .schema('edu')
        .from('v_institutions')
        .select('id, name')
        .order('id')
        .range(from, Math.min(from + PAGE, (id + 1) * PER_SITEMAP) - 1);
      if (error) throw error;
      for (const r of data ?? []) urls.push({ url: `${SITE_URL}${institutionHref(r.id, r.name)}`, changeFrequency: 'monthly', priority: 0.6 });
      if (!data || data.length < PAGE) break;
    }
  } catch (err) {
    console.error('[sitemap institutions]', err);
  }
  return urls;
}
