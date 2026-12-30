import { getDb } from '@/lib/db';
import { readBody, route } from '@/lib/http';
import { person } from '@/lib/inputs';
import { ensureUser } from '@/lib/session';
import { renameUser } from '@/lib/users';

export const PATCH = route(async (request) => {
  const { name } = await readBody(request, person);
  const user = await ensureUser(request);
  if (name) await renameUser(await getDb(), user.id, name);
  return { id: user.id, name };
});
