import { getDb } from '@/lib/db';
import { readBody, route } from '@/lib/http';
import { person } from '@/lib/inputs';
import { ensureUser } from '@/lib/session';
import { joinTrip } from '@/lib/trips';
import { renameUser } from '@/lib/users';

/** Joins the trip under the name they typed. */
export const POST = route<RouteContext<'/api/trips/[id]/members'>>(async (request, { params }) => {
  const { id } = await params;
  const { name } = await readBody(request, person);
  const db = await getDb();
  const user = await ensureUser(request);
  if (name && name !== user.name) await renameUser(db, user.id, name);
  return joinTrip(db, id, user.id);
});
