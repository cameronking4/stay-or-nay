import { findLinks, parseLink } from '@/lib/airbnb';
import { getDb } from '@/lib/db';
import { readBody, route } from '@/lib/http';
import { newTrip } from '@/lib/inputs';
import { LIMITS, RATES } from '@/lib/limits';
import { callerKey, limit } from '@/lib/rate-limit';
import { ensureUser } from '@/lib/session';
import { createTrip } from '@/lib/trips';

/**
 * Starts a trip straight away. The homes in the pasted text are added one by one from
 * the trip page, so nobody stares at a spinner before they get there.
 */
export const POST = route(async (request) => {
  const { text } = await readBody(request, newTrip);
  const db = await getDb();
  await limit(db, `trip:${callerKey(request)}`, RATES.tripPerIp);
  const user = await ensureUser(request);

  const links = findLinks(text).slice(0, LIMITS.linksPerPaste);
  const dated = links.map(parseLink).find((link) => link?.kind === 'listing' && link.checkIn);
  const id = await createTrip(db, user.id, dated?.kind === 'listing' ? dated : {});
  return { id, links };
});
