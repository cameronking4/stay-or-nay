import type { Db } from './db';
import { AppError } from './errors';
import { hash } from './ids';

/** Counts a hit and throws once a key goes over its limit for the current window. */
export async function limit(db: Db, key: string, { max, seconds }: { max: number; seconds: number }): Promise<void> {
  const bucket = Math.floor(Date.now() / 1000 / seconds);
  const [row] = await db.query<{ hits: number }>(
    `insert into rate_limits (key, bucket, hits, expires_at) values ($1, $2, 1, to_timestamp($3))
     on conflict (key, bucket) do update set hits = rate_limits.hits + 1 returning hits`,
    [`${key}:${seconds}`, bucket, (bucket + 1) * seconds],
  );
  // No cron needed: now and then, whoever is here sweeps up.
  if (Math.random() < 0.01) await db.query('delete from rate_limits where expires_at < now()');
  if ((row?.hits ?? 0) > max) throw new AppError('slow_down', 429, 'That was a lot at once. Try again in a few minutes.');
}

/** A stand-in for the caller's address, so no raw IP ends up in the database. */
export function callerKey(request: Request): string {
  const ip = request.headers.get('x-real-ip') ?? request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'local';
  return hash(`${ip}:${process.env.VERCEL_PROJECT_ID ?? 'stay-or-nay'}`).slice(0, 24);
}
