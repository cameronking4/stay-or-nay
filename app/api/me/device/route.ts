import { getDb } from '@/lib/db';
import { readBody, route } from '@/lib/http';
import { deviceCode } from '@/lib/inputs';
import { RATES } from '@/lib/limits';
import { callerKey, limit } from '@/lib/rate-limit';
import { currentUser, requireUser, setSession } from '@/lib/session';
import { createDeviceLink, LINK_MINUTES, redeemDeviceLink } from '@/lib/users';

/** Makes a one-time code for signing another device in as you. */
export const POST = route(async (request) => {
  const db = await getDb();
  await limit(db, `device:${callerKey(request)}`, RATES.linkPerIp);
  return { code: await createDeviceLink(db, (await requireUser()).id), minutes: LINK_MINUTES };
});

/** Uses the code on the other device. */
export const PUT = route(async (request) => {
  const { code, merge } = await readBody(request, deviceCode);
  const db = await getDb();
  await limit(db, `device:${callerKey(request)}`, RATES.linkPerIp);
  await setSession(request, await redeemDeviceLink(db, code, await currentUser(), merge));
  return { done: true };
});
