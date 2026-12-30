import { areaOf } from '@/lib/areas';
import { getDb } from '@/lib/db';
import { AppError } from '@/lib/errors';
import { route } from '@/lib/http';
import { requireUser } from '@/lib/session';
import { getFacts, setWhere } from '@/lib/trips';

export const maxDuration = 30;

/** The map on a home's card, and what's near it. */
export const GET = route<RouteContext<'/api/trips/[id]/homes/[homeId]/area'>>(async (_request, { params }) => {
  const { id, homeId } = await params;
  const db = await getDb();
  const facts = await getFacts(db, id, (await requireUser()).id, homeId);
  const area = await areaOf(db, facts).catch((error: unknown) => {
    console.warn('no map this time:', error instanceof Error ? error.message : error);
    throw new AppError('no_map', 503, "The map didn't load.");
  });
  if (!area) throw new AppError('no_spot', 404, "We don't know where this home is.");
  // The map wasn't there when this home was added.
  if (typeof facts.eat !== 'number') await setWhere(db, homeId, area);
  // Streets don't move, so the browser can keep it.
  return Response.json(area, { headers: { 'cache-control': 'private, max-age=604800' } });
});
