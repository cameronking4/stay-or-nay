import { getDb } from '@/lib/db';
import { readBody, route } from '@/lib/http';
import { winner } from '@/lib/inputs';
import { requireUser } from '@/lib/session';
import { setWinner } from '@/lib/trips';

/** The owner locks in the place everyone is staying, or opens it back up with null. */
export const PUT = route<RouteContext<'/api/trips/[id]/winner'>>(async (request, { params }) => {
  const { id } = await params;
  const { homeId } = await readBody(request, winner);
  return setWinner(await getDb(), id, (await requireUser()).id, homeId);
});
