import { type NextRequest, NextResponse } from 'next/server';
import { getMapPoints, parseFilters } from '@/lib/directory';

/** GET /api/map-points?<same filters as /search>  ->  compact points for the map. */
export async function GET(request: NextRequest) {
  const filters = parseFilters(Object.fromEntries(request.nextUrl.searchParams));
  try {
    const { points, capped } = await getMapPoints(filters);
    // Compact arrays: [id, name, lat, lng, typeCode]
    return NextResponse.json(
      { points: points.map((p) => [p.id, p.name, p.lat, p.lng, p.school_type_code]), capped },
      { headers: { 'Cache-Control': 'public, max-age=300, s-maxage=3600, stale-while-revalidate=86400' } },
    );
  } catch (err) {
    console.error(err);
    return NextResponse.json({ points: [], capped: false, error: 'Map data is not available right now.' }, { status: 200 });
  }
}
