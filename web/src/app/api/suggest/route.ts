import { type NextRequest, NextResponse } from 'next/server';
import { suggestInstitutions } from '@/lib/directory';

/** GET /api/suggest?q=tki  ->  up to 8 institutions for the search box. */
export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams.get('q') ?? '';
  try {
    const items = await suggestInstitutions(q);
    return NextResponse.json(
      { items },
      { headers: { 'Cache-Control': 'public, max-age=60, s-maxage=300, stale-while-revalidate=600' } },
    );
  } catch (err) {
    console.error(err);
    return NextResponse.json({ items: [] }, { status: 200 });
  }
}
