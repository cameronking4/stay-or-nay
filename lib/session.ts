import { cookies } from 'next/headers';
import { getDb } from './db';
import { AppError } from './errors';
import { hash } from './ids';
import { RATES } from './limits';
import { callerKey, limit } from './rate-limit';
import type { User } from './types';
import { createUser, findUser } from './users';

const COOKIE = 'stay-or-nay';
const YEAR = 60 * 60 * 24 * 365;

/** The database only ever sees a hash of the cookie. */
export async function sessionHash(): Promise<string | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  return token && token.length <= 64 ? hash(token) : null;
}

export async function currentUser(): Promise<User | null> {
  const key = await sessionHash();
  return key ? findUser(await getDb(), key) : null;
}

export async function requireUser(): Promise<User> {
  const user = await currentUser();
  if (!user) throw new AppError('no_session', 401, 'Open the trip link again to get back in.');
  return user;
}

/** Everyone starts out anonymous. Nobody signs up; they just get a cookie the first time they do something. */
export async function ensureUser(request: Request): Promise<User> {
  const known = await currentUser();
  if (known) return known;
  const db = await getDb();
  await limit(db, `person:${callerKey(request)}`, RATES.personPerIp);
  const { user, token } = await createUser(db);
  await setSession(request, token);
  return user;
}

export async function setSession(request: Request, token: string): Promise<void> {
  const proto = request.headers.get('x-forwarded-proto') ?? new URL(request.url).protocol.replace(':', '');
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: proto === 'https',
    path: '/',
    maxAge: YEAR,
  });
}
