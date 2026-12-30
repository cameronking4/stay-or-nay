import { getDb } from '@/lib/db';
import { route } from '@/lib/http';
import { requireUser } from '@/lib/session';
import { removeMember } from '@/lib/trips';

/** Leaves the trip (your own id), or takes someone off it (the owner). */
export const DELETE = route<RouteContext<'/api/trips/[id]/members/[memberId]'>>(async (_request, { params }) => {
  const { id, memberId } = await params;
  return { trip: await removeMember(await getDb(), id, (await requireUser()).id, memberId) };
});
