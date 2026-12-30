import { getDb } from '@/lib/db';
import { readBody, route } from '@/lib/http';
import { importHome } from '@/lib/import-home';
import { importInput } from '@/lib/inputs';
import { RATES } from '@/lib/limits';
import { callerKey, limit } from '@/lib/rate-limit';

export const maxDuration = 30;

/** Shows a home before it goes on a list. The share sheet lands here first. */
export const POST = route(async (request) => {
  const input = await readBody(request, importInput);
  const db = await getDb();
  await limit(db, `import:${callerKey(request)}`, RATES.importPerIp);
  return importHome(db, input);
});
