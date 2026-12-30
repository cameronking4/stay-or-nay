import { getDb } from '@/lib/db';
import { readBody, route } from '@/lib/http';
import { vote } from '@/lib/inputs';
import { requireUser } from '@/lib/session';
import { setVote } from '@/lib/trips';

/** Sets your vote on a home. A value of 0 takes it back. */
export const PUT = route<RouteContext<'/api/trips/[id]/votes'>>(async (request, { params }) => {
  const { id } = await params;
  const { homeId, value } = await readBody(request, vote);
  return setVote(await getDb(), id, (await requireUser()).id, homeId, value);
});
