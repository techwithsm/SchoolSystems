import { type NextRequest, NextResponse } from 'next/server';
import { getInstitutionsByIds } from '@/lib/directory';

/** GET /api/institutions?ids=a,b,c  ->  summary rows (for the shortlist, max 12). */
export async function GET(request: NextRequest) {
  const ids = (request.nextUrl.searchParams.get('ids') ?? '').split(',').filter(Boolean);
  try {
    const items = await getInstitutionsByIds(ids);
    return NextResponse.json({ items });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ items: [] });
  }
}
