/**
 * Everything a trip can do. Each function takes the database as its first argument,
 * so tests run them against an in-memory one.
 */
import type { Db, Query } from './db';
import { AppError, notFound, notMember, notOwner } from './errors';
import { newId, newTripId } from './ids';
import { LIMITS } from './limits';
import { STAR, STAY, type Facts, type Home, type Invite, type Stay, type Trip, type TripSummary, type VoteValue, type Where } from './types';

type Snapshot = {
  id: string;
  name: string | null;
  check_in: string | null;
  check_out: string | null;
  guests: number | null;
  owner_id: string;
  winner_id: string | null;
  version: number;
  members: { id: string; name: string }[];
  homes: { id: string; facts: Facts; note: string | null; addedBy: string; addedByName: string; addedAt: string }[];
  votes: { home: string; user: string; value: VoteValue; at: string }[];
};

// One round trip for the whole trip. Votes are filtered per person in `view`.
const SNAPSHOT = `
  select t.id, t.name, t.check_in::text as check_in, t.check_out::text as check_out, t.guests, t.owner_id, t.winner_id, t.version,
    coalesce((
      select json_agg(json_build_object('id', u.id, 'name', u.name) order by m.joined_at, u.id)
      from members m join users u on u.id = m.user_id where m.trip_id = t.id
    ), '[]') as members,
    coalesce((
      select json_agg(json_build_object('id', h.id, 'facts', h.facts, 'note', h.note,
        'addedBy', h.added_by, 'addedByName', u.name, 'addedAt', h.added_at) order by h.added_at, h.id)
      from homes h join users u on u.id = h.added_by where h.trip_id = t.id
    ), '[]') as homes,
    coalesce((
      select json_agg(json_build_object('home', v.home_id, 'user', v.user_id, 'value', v.value, 'at', v.voted_at))
      from votes v join homes h on h.id = v.home_id where h.trip_id = t.id
    ), '[]') as votes
  from trips t where t.id = $1`;

export async function getTrip(query: Query, tripId: string, userId: string): Promise<Trip> {
  const [row] = await query<Snapshot>(SNAPSHOT, [tripId]);
  if (!row) throw notFound();
  if (!row.members.some((member) => member.id === userId)) throw notMember();
  return view(row, userId);
}

/** Builds what one member may see. Other people's votes on a home stay hidden until you have voted on it. */
function view(row: Snapshot, me: string): Trip {
  const byHome = new Map<string, Snapshot['votes']>();
  const voted = new Map<string, number>();
  for (const vote of row.votes) {
    byHome.set(vote.home, [...(byHome.get(vote.home) ?? []), vote]);
    voted.set(vote.user, (voted.get(vote.user) ?? 0) + 1);
  }
  const homes = row.homes.map(({ facts, ...home }): Home => {
    const votes = byHome.get(home.id) ?? [];
    const mine = votes.find((vote) => vote.user === me);
    return {
      ...facts,
      ...home,
      myVote: mine?.value ?? 0,
      myVotedAt: mine?.at ?? null,
      votes: mine ? Object.fromEntries(votes.map((vote) => [vote.user, vote.value])) : null,
    };
  });
  return {
    id: row.id,
    version: row.version,
    name: row.name,
    title: titleFor(row.name, homes.map((home) => home.area)),
    checkIn: row.check_in,
    checkOut: row.check_out,
    guests: row.guests,
    ownerId: row.owner_id,
    winnerId: row.winner_id,
    me,
    members: row.members.map((member) => ({
      ...member,
      owner: member.id === row.owner_id,
      voted: voted.get(member.id) ?? 0,
    })),
    homes,
  };
}

/** The typed name, or the area most of the homes are in. */
export function titleFor(name: string | null, areas: (string | null)[]): string {
  if (name) return name;
  const counts = new Map<string, number>();
  for (const area of areas) if (area) counts.set(area, (counts.get(area) ?? 0) + 1);
  const [best] = [...counts].sort((a, b) => b[1] - a[1]);
  return best?.[0] ?? 'New trip';
}

/** The cheap question a phone asks every few seconds: did anything change, and am I still in? */
export async function peek(db: Db, tripId: string, tokenHash: string): Promise<{ version: number; userId: string | null }> {
  const [row] = await db.query<{ version: number; user_id: string | null }>(
    `select t.version, m.user_id
     from trips t
     left join sessions s on s.token_hash = $2
     left join members m on m.trip_id = t.id and m.user_id = s.user_id
     where t.id = $1`,
    [tripId, tokenHash],
  );
  if (!row) throw notFound();
  return { version: row.version, userId: row.user_id };
}

type Locked = { owner_id: string };

/** Locks the trip, checks membership, does the work, bumps the version and returns the fresh trip. */
async function change(
  db: Db,
  tripId: string,
  userId: string,
  work: (query: Query, trip: Locked) => Promise<void>,
): Promise<Trip> {
  return db.tx(async (query) => {
    const trip = await lock(query, tripId);
    const [member] = await query('select 1 from members where trip_id = $1 and user_id = $2', [tripId, userId]);
    if (!member) throw notMember();
    await work(query, trip);
    await bump(query, tripId);
    return getTrip(query, tripId, userId);
  });
}

async function lock(query: Query, tripId: string): Promise<Locked> {
  const [trip] = await query<Locked>('select owner_id from trips where id = $1 for update', [tripId]);
  if (!trip) throw notFound();
  return trip;
}

const bump = (query: Query, tripId: string) =>
  query('update trips set version = version + 1, updated_at = now() where id = $1', [tripId]);

const ownerOnly = (trip: Locked, userId: string) => {
  if (trip.owner_id !== userId) throw notOwner();
};

export async function createTrip(db: Db, userId: string, details: Partial<Stay> & { name?: string | null } = {}): Promise<string> {
  const id = newTripId();
  await db.tx(async (query) => {
    await query('insert into trips (id, name, check_in, check_out, guests, owner_id) values ($1, $2, $3, $4, $5, $6)', [
      id,
      details.name ?? null,
      details.checkIn ?? null,
      details.checkOut ?? null,
      details.guests ?? null,
      userId,
    ]);
    await query('insert into members (trip_id, user_id) values ($1, $2)', [id, userId]);
  });
  return id;
}

export const updateTrip = (db: Db, tripId: string, userId: string, details: Stay & { name: string | null }) =>
  change(db, tripId, userId, async (query, trip) => {
    ownerOnly(trip, userId);
    await query('update trips set name = $2, check_in = $3, check_out = $4, guests = $5 where id = $1', [
      tripId,
      details.name,
      details.checkIn,
      details.checkOut,
      details.guests,
    ]);
  });

export async function deleteTrip(db: Db, tripId: string, userId: string): Promise<void> {
  await db.tx(async (query) => {
    ownerOnly(await lock(query, tripId), userId);
    await query('delete from trips where id = $1', [tripId]);
  });
}

export async function joinTrip(db: Db, tripId: string, userId: string): Promise<Trip> {
  return db.tx(async (query) => {
    await lock(query, tripId);
    const [party] = await query<{ size: number; already: boolean }>(
      'select count(*)::int as size, coalesce(bool_or(user_id = $2), false) as already from members where trip_id = $1',
      [tripId, userId],
    );
    if (!party?.already) {
      if ((party?.size ?? 0) >= LIMITS.members) throw new AppError('full', 409, 'This trip is full.');
      await query('insert into members (trip_id, user_id) values ($1, $2)', [tripId, userId]);
      await bump(query, tripId);
    }
    return getTrip(query, tripId, userId);
  });
}

/**
 * Leave a trip, or let its owner take someone off it. Their votes go with them, so a
 * match never waits on somebody who isn't coming. The last person out deletes the trip.
 */
export async function removeMember(db: Db, tripId: string, userId: string, memberId: string): Promise<Trip | null> {
  return db.tx(async (query) => {
    const trip = await lock(query, tripId);
    if (memberId !== userId) ownerOnly(trip, userId);
    const [gone] = await query('delete from members where trip_id = $1 and user_id = $2 returning user_id', [tripId, memberId]);
    if (!gone) throw memberId === userId ? notMember() : new AppError('member_gone', 404, 'They already left.');
    await query('delete from votes v using homes h where h.id = v.home_id and h.trip_id = $1 and v.user_id = $2', [
      tripId,
      memberId,
    ]);
    if (trip.owner_id === memberId) {
      const [next] = await query<{ user_id: string }>(
        'select user_id from members where trip_id = $1 order by joined_at, user_id limit 1',
        [tripId],
      );
      if (!next) {
        await query('delete from trips where id = $1', [tripId]);
        return null;
      }
      await query('update trips set owner_id = $2 where id = $1', [tripId, next.user_id]);
    }
    await bump(query, tripId);
    return memberId === userId ? null : getTrip(query, tripId, userId);
  });
}

export type AddedHome = { trip: Trip; homeId: string; already: boolean };

export async function addHome(
  db: Db,
  tripId: string,
  userId: string,
  input: { facts: Facts; stay?: Stay; note?: string | null },
): Promise<AddedHome> {
  const { facts, stay } = input;
  let homeId = newId();
  let already = false;
  const trip = await change(db, tripId, userId, async (query) => {
    const [found] = await query<{ id: string }>('select id from homes where trip_id = $1 and listing_id = $2', [
      tripId,
      facts.listingId,
    ]);
    if (found) {
      homeId = found.id;
      already = true;
      return;
    }
    const [count] = await query<{ size: number }>('select count(*)::int as size from homes where trip_id = $1', [tripId]);
    if ((count?.size ?? 0) >= LIMITS.homes) {
      throw new AppError('too_many_homes', 409, `A trip holds ${LIMITS.homes} homes. Take one off to add another.`);
    }
    await query('insert into homes (id, trip_id, listing_id, facts, note, added_by) values ($1, $2, $3, $4, $5, $6)', [
      homeId,
      tripId,
      facts.listingId,
      JSON.stringify(facts),
      input.note ?? null,
      userId,
    ]);
    // The first link with dates in it sets the trip's dates.
    if (stay?.checkIn && stay.checkOut) {
      await query('update trips set check_in = $2, check_out = $3 where id = $1 and check_in is null', [
        tripId,
        stay.checkIn,
        stay.checkOut,
      ]);
    }
    if (stay?.guests) await query('update trips set guests = $2 where id = $1 and guests is null', [tripId, stay.guests]);
  });
  return { trip, homeId, already };
}

const mineOrOwner = async (query: Query, trip: Locked, tripId: string, userId: string, homeId: string) => {
  const [home] = await query<{ added_by: string }>('select added_by from homes where id = $1 and trip_id = $2', [homeId, tripId]);
  if (!home) throw homeGone();
  if (home.added_by !== userId && trip.owner_id !== userId) {
    throw new AppError('not_yours', 403, 'Only the person who added it, or the trip owner, can do that.');
  }
};

export const removeHome = (db: Db, tripId: string, userId: string, homeId: string) =>
  change(db, tripId, userId, async (query, trip) => {
    await mineOrOwner(query, trip, tripId, userId, homeId);
    await query('delete from homes where id = $1', [homeId]);
  });

export const setNote = (db: Db, tripId: string, userId: string, homeId: string, note: string | null) =>
  change(db, tripId, userId, async (query, trip) => {
    await mineOrOwner(query, trip, tripId, userId, homeId);
    await query('update homes set note = $2 where id = $1', [homeId, note]);
  });

export const setVote = (db: Db, tripId: string, userId: string, homeId: string, value: VoteValue) =>
  change(db, tripId, userId, async (query) => {
    const [home] = await query('select 1 from homes where id = $1 and trip_id = $2', [homeId, tripId]);
    if (!home) throw homeGone();
    if (value === 0) {
      await query('delete from votes where home_id = $1 and user_id = $2', [homeId, userId]);
      return;
    }
    // One top pick each. Starring a second home turns the first one into a plain yes.
    if (value === STAR) {
      await query(
        `update votes v set value = ${STAY} from homes h
         where h.id = v.home_id and h.trip_id = $1 and v.user_id = $2 and v.value = ${STAR} and v.home_id <> $3`,
        [tripId, userId, homeId],
      );
    }
    await query(
      `insert into votes (home_id, user_id, value) values ($1, $2, $3)
       on conflict (home_id, user_id) do update set value = excluded.value`,
      [homeId, userId, value],
    );
  });

export const setWinner = (db: Db, tripId: string, userId: string, homeId: string | null) =>
  change(db, tripId, userId, async (query, trip) => {
    ownerOnly(trip, userId);
    if (homeId) {
      const [home] = await query('select 1 from homes where id = $1 and trip_id = $2', [homeId, tripId]);
      if (!home) throw homeGone();
    }
    await query('update trips set winner_id = $2 where id = $1', [tripId, homeId]);
  });

/** What the trip knows about one home, for someone who's in it. */
export async function getFacts(db: Db, tripId: string, userId: string, homeId: string): Promise<Facts> {
  const [row] = await db.query<{ facts: Facts | null }>(
    `select h.facts from members m left join homes h on h.trip_id = m.trip_id and h.id = $3
     where m.trip_id = $1 and m.user_id = $2`,
    [tripId, userId, homeId],
  );
  if (!row) throw notMember();
  if (!row.facts) throw homeGone();
  return row.facts;
}

/** Fills in what the map found out after the home was added. Nobody needs a nudge about it, so the version stays. */
export const setWhere = (db: Db, homeId: string, { neighborhood, eat, station }: Where) =>
  db.query('update homes set facts = facts || $2::jsonb where id = $1', [homeId, JSON.stringify({ neighborhood, eat, station })]);

const homeGone = () => new AppError('home_gone', 404, 'That home was taken off the list.');

export async function getInvite(query: Query, tripId: string): Promise<Invite | null> {
  const [row] = await query<{
    id: string;
    name: string | null;
    check_in: string | null;
    check_out: string | null;
    from_name: string;
    members: string[];
    homes: { area: string | null; photo: string | null }[];
  }>(
    `select t.id, t.name, t.check_in::text as check_in, t.check_out::text as check_out, o.name as from_name,
       coalesce((select json_agg(u.name order by m.joined_at, u.id) from members m join users u on u.id = m.user_id
         where m.trip_id = t.id), '[]') as members,
       coalesce((select json_agg(json_build_object('area', h.facts->>'area', 'photo', h.facts->'photos'->>0) order by h.added_at, h.id)
         from homes h where h.trip_id = t.id), '[]') as homes
     from trips t join users o on o.id = t.owner_id where t.id = $1`,
    [tripId],
  );
  if (!row) return null;
  return {
    id: row.id,
    title: titleFor(row.name, row.homes.map((home) => home.area)),
    checkIn: row.check_in,
    checkOut: row.check_out,
    from: row.from_name,
    members: row.members.filter(Boolean),
    homes: row.homes.length,
    photos: row.homes.flatMap((home) => home.photo ?? []).slice(0, 3),
  };
}

export async function getTrips(db: Db, userId: string): Promise<TripSummary[]> {
  const rows = await db.query<{
    id: string;
    name: string | null;
    check_in: string | null;
    check_out: string | null;
    members: number;
    left: number;
    winner: string | null;
    homes: { area: string | null; photo: string | null }[];
  }>(
    `select t.id, t.name, t.check_in::text as check_in, t.check_out::text as check_out,
       (select count(*)::int from members where trip_id = t.id) as members,
       (select count(*)::int from homes h where h.trip_id = t.id
         and not exists (select 1 from votes v where v.home_id = h.id and v.user_id = $1)) as "left",
       (select facts->>'title' from homes where id = t.winner_id) as winner,
       coalesce((select json_agg(json_build_object('area', h.facts->>'area', 'photo', h.facts->'photos'->>0)
         order by (h.id is not distinct from t.winner_id) desc, h.added_at, h.id) from homes h where h.trip_id = t.id), '[]') as homes
     from trips t join members m on m.trip_id = t.id
     where m.user_id = $1 order by t.updated_at desc limit 50`,
    [userId],
  );
  return rows.map((row) => ({
    id: row.id,
    title: titleFor(row.name, row.homes.map((home) => home.area)),
    checkIn: row.check_in,
    checkOut: row.check_out,
    members: row.members,
    homes: row.homes.length,
    left: row.left,
    photo: row.homes.find((home) => home.photo)?.photo ?? null,
    winner: row.winner,
  }));
}
