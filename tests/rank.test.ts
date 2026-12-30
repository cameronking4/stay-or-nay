import { describe, expect, it } from 'vitest';
import { formatStay, isDay, stayDates } from '@/lib/dates';
import { isId, newId, newTripId } from '@/lib/ids';
import { applyVote, carryOver, deckOrder, names, shortlist, standing } from '@/lib/rank';
import { NAY, STAR, STAY, type Home, type Trip, type VoteValue } from '@/lib/types';
import { listing } from './helpers';

function trip(people: string[], votes: Record<string, VoteValue[]>): Trip {
  const homes = Object.entries(votes).map(([id, cast]): Home => {
    const byId = Object.fromEntries(people.map((person, i) => [person, cast[i] ?? 0]).filter(([, value]) => value !== 0));
    return {
      ...listing(id),
      id,
      note: null,
      addedBy: 'a',
      addedByName: 'A',
      addedAt: '',
      myVote: cast[0] ?? 0,
      myVotedAt: null,
      votes: cast[0] ? byId : null,
    };
  });
  return {
    id: 't',
    version: 1,
    name: null,
    title: 'Trip',
    checkIn: null,
    checkOut: null,
    guests: null,
    ownerId: people[0]!,
    winnerId: null,
    me: people[0]!,
    members: people.map((id) => ({ id, name: id.toUpperCase(), owner: false, voted: 0 })),
    homes,
  };
}

describe('dates', () => {
  it('reads like a person wrote it', () => {
    expect(formatStay('2027-03-05', '2027-03-08')).toBe('Mar 5 to 8');
    expect(formatStay('2027-01-30', '2027-02-02')).toBe('Jan 30 to Feb 2');
    expect(formatStay('2026-12-30', '2027-01-02')).toBe('Dec 30, 2026 to Jan 2, 2027');
    expect(formatStay(null, '2027-01-02')).toBe('');
  });

  it('only keeps real days in order', () => {
    expect(isDay('2027-02-29')).toBe(false);
    expect(isDay('2028-02-29')).toBe(true);
    expect(stayDates('2027-03-08', '2027-03-05')).toEqual({ checkIn: null, checkOut: null });
  });
});

describe('ids', () => {
  it('are long, random and easy to read out', () => {
    const ids = new Set(Array.from({ length: 500 }, newTripId));
    expect(ids.size).toBe(500);
    for (const id of ids) expect(isId(id)).toBe(true);
    expect(isId('Hello world')).toBe(false);
    expect(newId(16)).toHaveLength(16);
  });
});

describe('ranking', () => {
  it('needs everyone, and at least two people, for a match', () => {
    const state = (people: string[], cast: VoteValue[]) => {
      const t = trip(people, { h: cast });
      return standing(t, t.homes[0]!).state;
    };
    expect(state(['a'], [STAY])).toBe('open');
    expect(state(['a', 'b'], [STAY, STAR])).toBe('match');
    expect(state(['a', 'b', 'c'], [STAY, STAY, 0])).toBe('open');
    expect(state(['a', 'b', 'c'], [STAY, NAY, 0])).toBe('split');
    expect(state(['a', 'b'], [NAY, 0])).toBe('out');
  });

  it('puts agreement first, then enthusiasm, and leaves out what you have not swiped', () => {
    const t = trip(['a', 'b', 'c'], {
      nobody: [NAY, NAY, NAY],
      unseen: [0, STAR, STAR],
      split: [STAY, STAY, NAY],
      match: [STAY, STAY, STAY],
      loved: [STAR, STAR, STAY],
      waiting: [STAY, STAY, 0],
    });
    expect(shortlist(t).map((item) => item.home.id)).toEqual(['loved', 'match', 'waiting', 'split', 'nobody']);
  });

  it('gives each person a stable order of their own', () => {
    const cast: VoteValue[] = [0, 0];
    const t = trip(['a', 'b'], Object.fromEntries(Array.from({ length: 12 }, (_, i) => [`h${i}`, cast])));
    const mine = deckOrder(t).map((home) => home.id);
    expect(deckOrder(t).map((home) => home.id)).toEqual(mine);
    expect(deckOrder({ ...t, me: 'b' }).map((home) => home.id)).not.toEqual(mine);
    expect([...mine].sort()).toEqual(t.homes.map((home) => home.id).sort());
  });

  it('applies a vote the way the server does', () => {
    const t = trip(['a', 'b'], { one: [STAR, STAY], two: [0, 0] });
    const next = applyVote(t, 'two', STAR, 'now');
    expect(next.homes.map((home) => home.myVote)).toEqual([STAY, STAR]);
    expect(next.homes[0]?.votes).toEqual({ a: STAY, b: STAY });
    expect(next.members[0]?.voted).toBe(2);
    const undone = applyVote(next, 'two', 0);
    expect(undone.homes[1]).toMatchObject({ myVote: 0, votes: null, myVotedAt: null });
    // The trip passed in is left alone.
    expect(t.homes[1]?.myVote).toBe(0);
  });

  it('keeps the same objects for homes that came back unchanged', () => {
    const before = trip(['a', 'b'], { one: [STAY, STAY], two: [0, 0] });
    const answer = (): Trip => ({ ...structuredClone(before), version: 2 });
    expect(carryOver(before, answer())).toEqual(answer());
    expect(carryOver(before, answer()).homes).toBe(before.homes);

    const voted = applyVote(answer(), 'two', NAY);
    const after = carryOver(before, voted);
    expect(after).toEqual(voted);
    expect(after.homes[0]).toBe(before.homes[0]);
    expect(after.homes[1]).toBe(voted.homes[1]);

    const fewer = { ...answer(), homes: answer().homes.slice(1) };
    expect(carryOver(before, fewer).homes).toEqual([before.homes[1]]);
  });

  it('writes names like a sentence', () => {
    const people = ['Sam', 'Priya', 'Lee', '', 'Jo'].map((name) => ({ name }));
    expect(names(people.slice(0, 1))).toBe('Sam');
    expect(names(people.slice(0, 2))).toBe('Sam and Priya');
    expect(names(people.slice(0, 3))).toBe('Sam, Priya and Lee');
    expect(names(people)).toBe('Sam, Priya and 3 others');
    expect(names([{ name: '' }])).toBe('Someone');
  });
});
