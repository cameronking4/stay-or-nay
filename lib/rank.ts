import { NAY, STAR, STAY, type Home, type Member, type Trip, type VoteValue } from './types';

export const isYes = (value: VoteValue | undefined) => value === STAY || value === STAR;

/**
 * match  everyone in the party said yes
 * open   nobody said no, but someone still has to swipe
 * split  some yes, some no
 * out    nobody who swiped wants it
 */
export type Standing = {
  home: Home;
  state: 'match' | 'open' | 'split' | 'out';
  yes: Member[];
  stars: Member[];
  nays: Member[];
  waiting: Member[];
};

/** How a home is doing. Only means something once you have voted on it yourself. */
export function standing(trip: Trip, home: Home): Standing {
  const vote = (member: Member) => home.votes?.[member.id] ?? 0;
  const yes = trip.members.filter((member) => isYes(vote(member)));
  const nays = trip.members.filter((member) => vote(member) === NAY);
  const waiting = trip.members.filter((member) => vote(member) === 0);
  const state = !yes.length ? 'out' : nays.length ? 'split' : waiting.length || trip.members.length < 2 ? 'open' : 'match';
  return { home, state, yes, nays, waiting, stars: trip.members.filter((member) => vote(member) === STAR) };
}

const ORDER = { match: 0, open: 1, split: 1, out: 2 };

/** Best first: matches, then the most yeses, the fewest noes, the most top picks, the better rating. */
export function shortlist(trip: Trip): Standing[] {
  return trip.homes
    .filter((home) => home.votes)
    .map((home) => standing(trip, home))
    .sort(
      (a, b) =>
        ORDER[a.state] - ORDER[b.state] ||
        b.yes.length - a.yes.length ||
        a.nays.length - b.nays.length ||
        b.stars.length - a.stars.length ||
        (b.home.rating ?? 0) - (a.home.rating ?? 0) ||
        (b.home.reviews ?? 0) - (a.home.reviews ?? 0) ||
        a.home.id.localeCompare(b.home.id),
    );
}

export const matches = (trip: Trip) => shortlist(trip).filter((item) => item.state === 'match');

/** Everyone gets their own order, so the last home in the list isn't always the one people are tired for. */
export function deckOrder(trip: Trip): Home[] {
  const key = (home: Home) => scramble(`${trip.me}:${home.id}`);
  return [...trip.homes].sort((a, b) => key(a) - key(b));
}

function scramble(text: string): number {
  let value = 2166136261;
  for (let i = 0; i < text.length; i++) value = Math.imul(value ^ text.charCodeAt(i), 16777619);
  value = Math.imul(value ^ (value >>> 15), 2246822507);
  return (value ^ (value >>> 13)) >>> 0;
}

/** Applies your vote on this device right away, the same way the server will. */
export function applyVote(trip: Trip, homeId: string, value: VoteValue, at = new Date().toISOString()): Trip {
  const homes = trip.homes.map((home) => {
    if (home.id === homeId) {
      return {
        ...home,
        myVote: value,
        myVotedAt: value === 0 ? null : (home.myVotedAt ?? at),
        votes: value === 0 ? null : { ...home.votes, [trip.me]: value },
      };
    }
    if (value === STAR && home.myVote === STAR) {
      return { ...home, myVote: STAY as VoteValue, votes: { ...home.votes, [trip.me]: STAY as VoteValue } };
    }
    return home;
  });
  const voted = homes.filter((home) => home.myVote !== 0).length;
  return {
    ...trip,
    homes,
    members: trip.members.map((member) => (member.id === trip.me ? { ...member, voted } : member)),
  };
}

/** Keeps the same objects for homes that didn't change, so their cards have nothing to draw again. */
export function carryOver(before: Trip, trip: Trip): Trip {
  const known = new Map(before.homes.map((home) => [home.id, home]));
  const homes = trip.homes.map((home) => {
    const old = known.get(home.id);
    return old && JSON.stringify(old) === JSON.stringify(home) ? old : home;
  });
  const same = homes.length === before.homes.length && homes.every((home, i) => home === before.homes[i]);
  return { ...trip, homes: same ? before.homes : homes };
}

/** "Sam", "Sam and Priya", "Sam, Priya and 2 others". */
export function names(members: { name: string }[]): string {
  const all = members.map((member) => member.name || 'Someone');
  if (all.length <= 2) return all.join(' and ');
  if (all.length === 3) return `${all[0]}, ${all[1]} and ${all[2]}`;
  return `${all[0]}, ${all[1]} and ${all.length - 2} others`;
}
