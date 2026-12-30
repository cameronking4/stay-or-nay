/** People, without accounts. A browser gets a random token; everything else hangs off it. */
import type { Db, Query } from './db';
import { AppError } from './errors';
import { hash, newId, newToken } from './ids';
import { STAR, STAY, type User } from './types';

export const LINK_MINUTES = 15;

export async function findUser(db: Db, tokenHash: string): Promise<User | null> {
  const [user] = await db.query<User>(
    'select u.id, u.name from sessions s join users u on u.id = s.user_id where s.token_hash = $1',
    [tokenHash],
  );
  return user ?? null;
}

export async function createUser(db: Db, name = ''): Promise<{ user: User; token: string }> {
  const user = { id: newId(), name };
  const token = newToken();
  await db.tx(async (query) => {
    await query('insert into users (id, name) values ($1, $2)', [user.id, user.name]);
    await query('insert into sessions (token_hash, user_id) values ($1, $2)', [hash(token), user.id]);
  });
  return { user, token };
}

export async function renameUser(db: Db, userId: string, name: string): Promise<void> {
  await db.tx(async (query) => {
    await query('update users set name = $2 where id = $1', [userId, name]);
    // Their name shows up in every trip they're in, so other phones need to hear about it.
    await bumpTripsOf(query, userId);
  });
}

/** A one-time code that signs another device in as the same person. */
export async function createDeviceLink(db: Db, userId: string): Promise<string> {
  const code = newToken();
  await db.query('delete from device_links where user_id = $1 or expires_at < now()', [userId]);
  await db.query(
    `insert into device_links (code_hash, user_id, expires_at) values ($1, $2, now() + interval '${LINK_MINUTES} minutes')`,
    [hash(code), userId],
  );
  return code;
}

export async function peekDeviceLink(db: Db, code: string): Promise<User | null> {
  const [user] = await db.query<User>(
    'select u.id, u.name from device_links d join users u on u.id = d.user_id where d.code_hash = $1 and d.expires_at > now()',
    [hash(code)],
  );
  return user ?? null;
}

/** How many trips this person is in. */
export async function countTrips(query: Query, userId: string): Promise<number> {
  const [row] = await query<{ trips: number }>('select count(*)::int as trips from members where user_id = $1', [userId]);
  return row?.trips ?? 0;
}

/**
 * Uses up the code and signs this browser in as its owner.
 *
 * If this browser already has trips under another identity (you tapped "join" on the laptop first),
 * the two can become one. That hands the trips to whoever made the link, and links can be sent to
 * people as a trick, so it only happens when `merge` says they were asked.
 */
export async function redeemDeviceLink(db: Db, code: string, current: User | null, merge = false): Promise<string> {
  const token = newToken();
  await db.tx(async (query) => {
    const [link] = await query<{ user_id: string }>(
      'delete from device_links where code_hash = $1 and expires_at > now() returning user_id',
      [hash(code)],
    );
    if (!link) throw new AppError('link_expired', 410, 'That link was already used, or it expired. Make a new one.');
    if (current && current.id !== link.user_id && (await countTrips(query, current.id))) {
      // Throwing puts the code back, so they can still say yes.
      if (!merge) throw new AppError('has_trips', 409, 'This browser already has trips of its own.');
      await mergePeople(query, current.id, link.user_id);
    }
    await query('insert into sessions (token_hash, user_id) values ($1, $2)', [hash(token), link.user_id]);
  });
  return token;
}

async function mergePeople(query: Query, from: string, into: string): Promise<void> {
  await bumpTripsOf(query, from);
  await query(
    `insert into members (trip_id, user_id, joined_at) select trip_id, $2, joined_at from members where user_id = $1
     on conflict do nothing`,
    [from, into],
  );
  // The identity you keep wins where both voted. Its top pick wins too, but only in a trip where it has one.
  await query(
    `insert into votes (home_id, user_id, value, voted_at)
     select v.home_id, $2,
       case when v.value = ${STAR} and exists (
         select 1 from votes kept join homes k on k.id = kept.home_id
         where kept.user_id = $2 and kept.value = ${STAR} and k.trip_id = h.trip_id
       ) then ${STAY} else v.value end,
       v.voted_at
     from votes v join homes h on h.id = v.home_id where v.user_id = $1
     on conflict do nothing`,
    [from, into],
  );
  await query('update homes set added_by = $2 where added_by = $1', [from, into]);
  await query('update trips set owner_id = $2 where owner_id = $1', [from, into]);
  await query('update sessions set user_id = $2 where user_id = $1', [from, into]);
  await query('delete from users where id = $1', [from]);
}

/** Tells every trip someone is in that something changed. Locks them in one order, or two of these could wait on each other forever. */
const bumpTripsOf = (query: Query, userId: string) =>
  query(
    `update trips set version = version + 1 where id in (
       select id from trips where id in (select trip_id from members where user_id = $1) order by id for update
     )`,
    [userId],
  );
