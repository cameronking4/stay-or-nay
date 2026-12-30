import { getDb } from '@/lib/db';
import { readBody, route } from '@/lib/http';
import { importHome } from '@/lib/import-home';
import { newHome } from '@/lib/inputs';
import { RATES } from '@/lib/limits';
import { callerKey, limit } from '@/lib/rate-limit';
import { requireUser } from '@/lib/session';
import { addHome, getTrip } from '@/lib/trips';

// Leaves room for a slow answer from Airbnb.
export const maxDuration = 30;

/** Reads one Airbnb link and puts the home on the list. */
export const POST = route<RouteContext<'/api/trips/[id]/homes'>>(async (request, { params }) => {
  const { id } = await params;
  const { note, ...input } = await readBody(request, newHome);
  const db = await getDb();
  const user = await requireUser();
  await getTrip(db.query, id, user.id); // Not a member? Say so before asking Airbnb for anything.
  await limit(db, `import:${user.id}`, RATES.importPerUser);
  await limit(db, `import:${callerKey(request)}`, RATES.importPerIp);
  return addHome(db, id, user.id, { ...(await importHome(db, input)), note });
});
