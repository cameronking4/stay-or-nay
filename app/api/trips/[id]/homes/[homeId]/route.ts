import { getDb } from '@/lib/db';
import { readBody, route } from '@/lib/http';
import { homeNote } from '@/lib/inputs';
import { requireUser } from '@/lib/session';
import { removeHome, setNote } from '@/lib/trips';

type Context = RouteContext<'/api/trips/[id]/homes/[homeId]'>;

export const PATCH = route<Context>(async (request, { params }) => {
  const { id, homeId } = await params;
  const { note } = await readBody(request, homeNote);
  return setNote(await getDb(), id, (await requireUser()).id, homeId, note);
});

export const DELETE = route<Context>(async (_request, { params }) => {
  const { id, homeId } = await params;
  return removeHome(await getDb(), id, (await requireUser()).id, homeId);
});
