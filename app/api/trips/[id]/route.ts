import { getDb } from '@/lib/db';
import { notMember } from '@/lib/errors';
import { readBody, route } from '@/lib/http';
import { tripDetails } from '@/lib/inputs';
import { requireUser, sessionHash } from '@/lib/session';
import { deleteTrip, getTrip, peek, updateTrip } from '@/lib/trips';

type Context = RouteContext<'/api/trips/[id]'>;

/** Phones call this every few seconds with the version they have. Most of the time the answer is an empty 204. */
export const GET = route<Context>(async (request, { params }) => {
  const { id } = await params;
  const db = await getDb();
  const { version, userId } = await peek(db, id, (await sessionHash()) ?? '');
  if (!userId) throw notMember();
  if (new URL(request.url).searchParams.get('v') === String(version)) {
    return new Response(null, { status: 204, headers: { 'cache-control': 'private, no-store' } });
  }
  return getTrip(db.query, id, userId);
});

export const PATCH = route<Context>(async (request, { params }) => {
  const { id } = await params;
  const details = await readBody(request, tripDetails);
  return updateTrip(await getDb(), id, (await requireUser()).id, details);
});

export const DELETE = route<Context>(async (_request, { params }) => {
  const { id } = await params;
  await deleteTrip(await getDb(), id, (await requireUser()).id);
  return { deleted: true };
});
