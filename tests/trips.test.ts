import { beforeAll, describe, expect, it } from 'vitest';
import type { Db } from '@/lib/db';
import { importHome } from '@/lib/import-home';
import { limit } from '@/lib/rate-limit';
import { matches, shortlist } from '@/lib/rank';
import { migrate } from '@/lib/schema';
import {
  addHome,
  createTrip,
  deleteTrip,
  getFacts,
  getInvite,
  getTrip,
  getTrips,
  joinTrip,
  peek,
  removeHome,
  removeMember,
  setNote,
  setVote,
  setWhere,
  setWinner,
  updateTrip,
} from '@/lib/trips';
import { NAY, STAR, STAY } from '@/lib/types';
import { createDeviceLink, createUser, findUser, peekDeviceLink, redeemDeviceLink, renameUser } from '@/lib/users';
import { hash } from '@/lib/ids';
import { fakeFetch, listing, page, person, testDb } from './helpers';

let db: Db;
beforeAll(async () => {
  db = await testDb();
});

/** A trip with some homes and a party. Returns ids by name. */
async function setup(people: string[], homes: number) {
  const ids = await Promise.all(people.map((name) => person(db, name)));
  const [owner, ...rest] = ids as [string, ...string[]];
  const trip = await createTrip(db, owner);
  const homeIds: string[] = [];
  for (let i = 0; i < homes; i++) {
    homeIds.push((await addHome(db, trip, owner, { facts: listing(`${Math.floor(Math.random() * 1e12)}`) })).homeId);
  }
  for (const id of rest) await joinTrip(db, trip, id);
  return { trip, owner, ids, homes: homeIds };
}

const fails = (work: Promise<unknown>, code: string) => expect(work).rejects.toMatchObject({ code });

describe('migrations', () => {
  it('can run again without doing anything', async () => {
    const versions = () => db.query<{ version: number }>('select version from schema_version order by version');
    const before = await versions();
    await migrate(db);
    expect(before.length).toBeGreaterThan(0);
    expect(await versions()).toEqual(before);
  });
});

describe('starting and joining', () => {
  it('needs an invite before it shows anything', async () => {
    const { trip } = await setup(['Ana'], 1);
    const stranger = await person(db, 'Stranger');
    await fails(getTrip(db.query, trip, stranger), 'not_member');
    await fails(getTrip(db.query, 'nope', stranger), 'not_found');
    const invite = await getInvite(db.query, trip);
    expect(invite).toMatchObject({ from: 'Ana', homes: 1, title: 'Pine Hollow', members: ['Ana'] });
    expect(JSON.stringify(invite)).not.toContain('listingId');
    expect(await getInvite(db.query, 'nope')).toBeNull();
  });

  it('joins once, however often you tap', async () => {
    const { trip } = await setup(['Ana'], 0);
    const ben = await person(db, 'Ben');
    await joinTrip(db, trip, ben);
    const again = await joinTrip(db, trip, ben);
    expect(again.members.map((member) => member.name)).toEqual(['Ana', 'Ben']);
    expect(again.members[0]?.owner).toBe(true);
  });

  it('names itself after where the homes are until someone types a name', async () => {
    const { trip, owner } = await setup(['Ana'], 0);
    expect((await getTrip(db.query, trip, owner)).title).toBe('New trip');
    await addHome(db, trip, owner, { facts: listing('1', { area: 'Big Bear' }) });
    await addHome(db, trip, owner, { facts: listing('2', { area: 'Arrowhead' }) });
    const { trip: third } = await addHome(db, trip, owner, { facts: listing('3', { area: 'Arrowhead' }) });
    expect(third.title).toBe('Arrowhead');
    const named = await updateTrip(db, trip, owner, { name: 'Snow weekend', checkIn: null, checkOut: null, guests: 4 });
    expect(named).toMatchObject({ title: 'Snow weekend', name: 'Snow weekend', guests: 4 });
  });

  it('takes its dates from the first link that has them', async () => {
    const { trip, owner } = await setup(['Ana'], 1);
    const stay = { checkIn: '2027-03-05', checkOut: '2027-03-08', guests: 4 };
    const first = await addHome(db, trip, owner, { facts: listing('10'), stay });
    expect(first.trip).toMatchObject(stay);
    const later = { checkIn: '2027-06-01', checkOut: '2027-06-02', guests: 9 };
    expect((await addHome(db, trip, owner, { facts: listing('11'), stay: later })).trip).toMatchObject(stay);
  });
});

describe('homes', () => {
  it('adds the same listing once', async () => {
    const { trip, owner } = await setup(['Ana'], 0);
    const first = await addHome(db, trip, owner, { facts: listing('77') });
    const second = await addHome(db, trip, owner, { facts: listing('77') });
    expect(second).toMatchObject({ already: true, homeId: first.homeId });
    expect(second.trip.homes).toHaveLength(1);
  });

  it('lets anyone in the trip add, and only the adder or the owner remove', async () => {
    const { trip, owner, ids } = await setup(['Ana', 'Ben', 'Cy'], 0);
    const [, ben, cy] = ids as [string, string, string];
    const { homeId } = await addHome(db, trip, ben, { facts: listing('88'), note: 'It has a sauna' });
    await fails(removeHome(db, trip, cy, homeId), 'not_yours');
    await fails(setNote(db, trip, cy, homeId, 'x'), 'not_yours');
    expect((await setNote(db, trip, ben, homeId, 'Two saunas')).homes[0]).toMatchObject({
      note: 'Two saunas',
      addedByName: 'Ben',
    });
    expect((await removeHome(db, trip, owner, homeId)).homes).toHaveLength(0);
    await fails(removeHome(db, trip, owner, homeId), 'home_gone');
    await fails(addHome(db, trip, await person(db, 'Stranger'), { facts: listing('89') }), 'not_member');
  });
});

describe('where a home is', () => {
  it('is for people in the trip, and filling it in wakes nobody up', async () => {
    const { trip, owner, homes } = await setup(['Ana'], 1);
    const before = await getTrip(db.query, trip, owner);
    await fails(getFacts(db, trip, await person(db, 'Eve'), homes[0]!), 'not_member');
    await fails(getFacts(db, trip, owner, 'nosuchhome'), 'home_gone');
    expect(await getFacts(db, trip, owner, homes[0]!)).toMatchObject({ lat: 45.1, neighborhood: null });

    await setWhere(db, homes[0]!, { neighborhood: 'Harbor', eat: 12, station: null });
    const after = await getTrip(db.query, trip, owner);
    expect(after.homes[0]).toMatchObject({ title: before.homes[0]!.title, neighborhood: 'Harbor', eat: 12 });
    expect(after.version).toBe(before.version);
  });
});

describe('voting', () => {
  it("hides other people's votes on a home until you vote on it", async () => {
    const { trip, ids, homes } = await setup(['Ana', 'Ben'], 2);
    const [ana, ben] = ids as [string, string];
    const [a, b] = homes as [string, string];
    await setVote(db, trip, ben, a, STAY);
    await setVote(db, trip, ben, b, NAY);

    const before = await getTrip(db.query, trip, ana);
    expect(before.homes.map((home) => home.votes)).toEqual([null, null]);
    expect(before.members.find((member) => member.id === ben)?.voted).toBe(2);
    // The number of homes someone has swiped is public. Which way they went is not, anywhere in the payload.
    expect(JSON.stringify(before.homes)).not.toContain(ben);

    const after = await setVote(db, trip, ana, a, STAY);
    expect(after.homes.find((home) => home.id === a)?.votes).toEqual({ [ana]: STAY, [ben]: STAY });
    expect(after.homes.find((home) => home.id === b)?.votes).toBeNull();

    const undone = await setVote(db, trip, ana, a, 0);
    expect(undone.homes.find((home) => home.id === a)).toMatchObject({ votes: null, myVote: 0, myVotedAt: null });
  });

  it('keeps one top pick per person and turns the old one into a yes', async () => {
    const { trip, ids, homes } = await setup(['Ana', 'Ben'], 3);
    const [ana, ben] = ids as [string, string];
    const [a, b] = homes as [string, string];
    await setVote(db, trip, ben, a, STAR);
    await setVote(db, trip, ana, a, STAR);
    const after = await setVote(db, trip, ana, b, STAR);
    const vote = (id: string) => after.homes.find((home) => home.id === id)?.votes?.[ana];
    expect([vote(a), vote(b)]).toEqual([STAY, STAR]);
    expect(after.homes.find((home) => home.id === a)?.votes?.[ben]).toBe(STAR);
  });

  it('only matches when the whole party said yes', async () => {
    const { trip, ids, homes } = await setup(['Ana', 'Ben', 'Cy'], 2);
    const [ana, ben, cy] = ids as [string, string, string];
    const [a, b] = homes as [string, string];
    await setVote(db, trip, ana, a, STAY);
    await setVote(db, trip, ana, b, STAY);
    await setVote(db, trip, ben, a, STAR);
    await setVote(db, trip, ben, b, NAY);
    expect(matches(await getTrip(db.query, trip, ana))).toHaveLength(0);
    await setVote(db, trip, cy, a, STAY);
    await setVote(db, trip, cy, b, STAY);
    const list = shortlist(await getTrip(db.query, trip, ana));
    expect(list.map((item) => [item.home.id, item.state])).toEqual([
      [a, 'match'],
      [b, 'split'],
    ]);
  });

  it('refuses votes from outside and on homes from another trip', async () => {
    const one = await setup(['Ana'], 1);
    const two = await setup(['Ben'], 1);
    await fails(setVote(db, one.trip, two.owner, one.homes[0]!, STAY), 'not_member');
    await fails(setVote(db, one.trip, one.owner, two.homes[0]!, STAY), 'home_gone');
    await fails(setWinner(db, one.trip, one.owner, two.homes[0]!), 'home_gone');
  });
});

describe('running the trip', () => {
  it('keeps the owner things for the owner', async () => {
    const { trip, owner, ids, homes } = await setup(['Ana', 'Ben'], 1);
    const ben = ids[1]!;
    const blank = { name: 'Mine now', checkIn: null, checkOut: null, guests: null };
    await fails(updateTrip(db, trip, ben, blank), 'not_owner');
    await fails(setWinner(db, trip, ben, homes[0]!), 'not_owner');
    await fails(removeMember(db, trip, ben, owner), 'not_owner');
    await fails(deleteTrip(db, trip, ben), 'not_owner');
    expect((await setWinner(db, trip, owner, homes[0]!)).winnerId).toBe(homes[0]);
    // Taking the winner off the list un-picks it instead of breaking the trip.
    expect((await removeHome(db, trip, owner, homes[0]!)).winnerId).toBeNull();
    await deleteTrip(db, trip, owner);
    await fails(getTrip(db.query, trip, owner), 'not_found');
  });

  it('drops the votes of someone who leaves, so the rest can still agree', async () => {
    const { trip, owner, ids, homes } = await setup(['Ana', 'Ben', 'Cy'], 1);
    const [ana, ben, cy] = ids as [string, string, string];
    const home = homes[0]!;
    await setVote(db, trip, ana, home, STAY);
    await setVote(db, trip, ben, home, STAY);
    await setVote(db, trip, cy, home, NAY);
    const after = await removeMember(db, trip, owner, cy);
    expect(matches(after!)).toHaveLength(1);
    await fails(getTrip(db.query, trip, cy), 'not_member');
  });

  it('takes a double tap on Remove without throwing the owner out', async () => {
    const { trip, owner, ids } = await setup(['Ana', 'Ben'], 0);
    await removeMember(db, trip, owner, ids[1]!);
    await fails(removeMember(db, trip, owner, ids[1]!), 'member_gone');
    await fails(removeMember(db, trip, ids[1]!, ids[1]!), 'not_member');
    expect((await getTrip(db.query, trip, owner)).members).toHaveLength(1);
  });

  it('hands the trip on when the owner leaves, and deletes it with the last person', async () => {
    const { trip, owner, ids } = await setup(['Ana', 'Ben'], 1);
    const ben = ids[1]!;
    expect(await removeMember(db, trip, owner, owner)).toBeNull();
    expect((await getTrip(db.query, trip, ben)).ownerId).toBe(ben);
    await removeMember(db, trip, ben, ben);
    await fails(getTrip(db.query, trip, ben), 'not_found');
  });

  it('lists your trips with what is left to do', async () => {
    const { trip, owner, homes } = await setup(['Ana', 'Ben'], 3);
    await setVote(db, trip, owner, homes[0]!, STAY);
    const [summary] = await getTrips(db, owner);
    expect(summary).toMatchObject({ id: trip, title: 'Pine Hollow', members: 2, homes: 3, left: 2, winner: null });
    expect(summary?.photo).toContain('muscache.com');
  });

  it('bumps the version on every change, so phones know to refresh', async () => {
    const { user, token } = await createUser(db, 'Ana');
    const trip = await createTrip(db, user.id);
    const start = await peek(db, trip, hash(token));
    expect(start).toEqual({ version: 1, userId: user.id });
    expect((await peek(db, trip, hash('someone else'))).userId).toBeNull();
    const { homeId } = await addHome(db, trip, user.id, { facts: listing('5') });
    await setVote(db, trip, user.id, homeId, STAY);
    await renameUser(db, user.id, 'Anna');
    expect((await peek(db, trip, hash(token))).version).toBe(4);
    await fails(peek(db, 'nope', hash(token)), 'not_found');
  });

  it('survives everyone swiping at once', async () => {
    const { trip, ids, homes } = await setup(['A', 'B', 'C', 'D'], 5);
    await Promise.all(ids.flatMap((id) => homes.map((home) => setVote(db, trip, id, home, STAY))));
    const after = await getTrip(db.query, trip, ids[0]!);
    expect(matches(after)).toHaveLength(5);
    expect(after.version).toBe(1 + 5 + 3 + 20);
  });
});

describe('one person, several devices', () => {
  it('signs a second device in once', async () => {
    const { user } = await createUser(db, 'Ana');
    const code = await createDeviceLink(db, user.id);
    expect(await peekDeviceLink(db, code)).toEqual(user);
    const token = await redeemDeviceLink(db, code, null);
    expect(await findUser(db, hash(token))).toEqual(user);
    await fails(redeemDeviceLink(db, code, null), 'link_expired');
    expect(await peekDeviceLink(db, code)).toBeNull();
  });

  it("doesn't touch a browser's own trips without being told to", async () => {
    const { trip, owner: sam } = await setup(['Sam'], 1);
    const [{ user: thief }, { user: visitor }] = await Promise.all([createUser(db, 'ready to swipe'), createUser(db, '')]);
    const code = await createDeviceLink(db, thief.id);
    await fails(redeemDeviceLink(db, code, { id: sam, name: 'Sam' }), 'has_trips');
    expect((await getTrip(db.query, trip, sam)).ownerId).toBe(sam);
    await fails(getTrip(db.query, trip, thief.id), 'not_member');
    // The code is still good, and a browser with nothing to lose just switches.
    const token = await redeemDeviceLink(db, code, visitor);
    expect((await findUser(db, hash(token)))?.id).toBe(thief.id);
  });

  it('folds an accidental second self into the first', async () => {
    const { trip, owner: ana, homes } = await setup(['Ana', 'Ben'], 2);
    const laptop = await createUser(db, 'Ana again');
    await joinTrip(db, trip, laptop.user.id);
    await setVote(db, trip, ana, homes[0]!, STAR);
    await setVote(db, trip, laptop.user.id, homes[0]!, NAY);
    await setVote(db, trip, laptop.user.id, homes[1]!, STAR);
    const side = await createTrip(db, laptop.user.id, { name: 'Started on the laptop' });
    const { homeId: starred } = await addHome(db, side, laptop.user.id, { facts: listing('404') });
    await setVote(db, side, laptop.user.id, starred, STAR);

    await redeemDeviceLink(db, await createDeviceLink(db, ana), laptop.user, true);
    const after = await getTrip(db.query, trip, ana);
    expect(after.members.map((member) => member.name)).toEqual(['Ana', 'Ben']);
    expect(homes.map((id) => after.homes.find((home) => home.id === id)?.myVote)).toEqual([STAR, STAY]);
    // One top pick per trip, so the one in the trip only the laptop knew about survives.
    expect(await getTrip(db.query, side, ana)).toMatchObject({ ownerId: ana, homes: [{ myVote: STAR }] });
    // The laptop's old cookie still works, and now it's Ana.
    expect((await findUser(db, hash(laptop.token)))?.id).toBe(ana);
  });
});

describe('importing', () => {
  const url = 'https://www.airbnb.com/rooms/4242424242';

  it('fetches a listing once and remembers it', async () => {
    const { fetcher, calls } = fakeFetch({ [url]: { body: page() } });
    const text = `Check this out ${url}?check_in=2027-03-05&check_out=2027-03-08&adults=3`;
    const first = await importHome(db, { text }, fetcher);
    expect(first).toMatchObject({
      facts: { title: 'Cedar & Stone Cabin / Lake view', listingId: '4242424242' },
      stay: { checkIn: '2027-03-05', checkOut: '2027-03-08', guests: 3 },
    });
    await importHome(db, { text: url }, fetcher);
    expect(calls).toHaveLength(1);
  });

  it('asks for a name when Airbnb does not answer, then takes one', async () => {
    const blocked = fakeFetch({ 'https://www.airbnb.com/rooms/5151515151': { status: 403 } }).fetcher;
    const text = 'Cabin in Pine Hollow · ★4.9 · 2 bedrooms · 3 beds · 1 bath https://www.airbnb.com/rooms/5151515151';
    await expect(importHome(db, { text }, blocked)).rejects.toMatchObject({
      code: 'needs_name',
      extra: { guess: 'Cabin in Pine Hollow' },
    });
    const { facts } = await importHome(db, { text, manual: { title: 'The one with the dock', area: ' East  Shore ' } }, blocked);
    expect(facts).toMatchObject({ title: 'The one with the dock', bedrooms: 2, neighborhood: 'East Shore', area: 'Pine Hollow', photos: [] });
  });

  it("uses what the person's browser read, without letting it into the shared cache", async () => {
    const id = '6262626262';
    const text = `https://www.airbnb.com/rooms/${id}`;
    const blocked = fakeFetch({ [text]: { status: 403 } });
    const sent = { ogUrl: text, ogTitle: 'Cabin in Pine Hollow · 1 bedroom', ogDescription: 'Sent by the bookmarklet' };
    const { facts } = await importHome(db, { text, page: sent }, blocked.fetcher);
    expect(facts.title).toBe('Sent by the bookmarklet');
    expect(blocked.calls).toHaveLength(0);
    // Tags left over from the last home someone looked at are ignored.
    const stale = { ...sent, ogUrl: 'https://www.airbnb.com/rooms/1' };
    await expect(importHome(db, { text, page: stale }, blocked.fetcher)).rejects.toMatchObject({ code: 'needs_name' });
    await expect(importHome(db, { text }, blocked.fetcher)).rejects.toMatchObject({ code: 'needs_name' });
  });

  it('explains links it cannot use', async () => {
    const { fetcher } = fakeFetch({ 'https://www.airbnb.com/rooms/7373737373': { status: 404 } });
    const code = (text: string, expected: string) => expect(importHome(db, { text }, fetcher)).rejects.toMatchObject({ code: expected });
    await code('hello', 'no_link');
    await code('https://www.airbnb.com/experiences/12', 'not_a_home');
    await code('https://www.airbnb.com/s/Paris/homes', 'not_a_home');
    await code('https://abnb.me/broken', 'short_link');
    await code('https://www.airbnb.com/rooms/7373737373', 'gone');
  });
});

describe('rate limits', () => {
  it('lets a normal pace through and stops a flood', async () => {
    const rule = { max: 3, seconds: 3600 };
    for (let i = 0; i < 3; i++) await limit(db, 'someone', rule);
    await fails(limit(db, 'someone', rule), 'slow_down');
    await limit(db, 'someone else', rule);
  });
});
