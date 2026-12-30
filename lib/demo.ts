import { HOMES } from './demo-homes';
import { applyVote } from './rank';
import { STAY, type Trip, type VoteValue } from './types';

/** How the other two voted, in the order of the homes above. */
const VOTES: Record<string, VoteValue[]> = { maya: [2, 3, 1, 2, 2], theo: [3, 2, 2, 1, 2] };
/** Theo hasn't got to the last home yet. He does a few seconds after you finish. */
export const LATE = { member: 'theo', home: 'demo-5' };

export const demoTrip = (): Trip => ({
  id: 'demo',
  version: 1,
  name: 'Long weekend',
  title: 'Long weekend',
  checkIn: null,
  checkOut: null,
  guests: 3,
  ownerId: 'you',
  winnerId: null,
  me: 'you',
  members: [
    { id: 'you', name: 'You', owner: true, voted: 0 },
    { id: 'maya', name: 'Maya', owner: false, voted: 5 },
    { id: 'theo', name: 'Theo', owner: false, voted: 4 },
  ],
  homes: HOMES.map((home, i) => ({
    ...home,
    id: `demo-${i + 1}`,
    listingId: '',
    url: 'https://www.airbnb.com',
    addedAt: '',
    myVote: 0,
    myVotedAt: null,
    votes: null,
  })),
});

/** Your vote, plus everyone else's on that home, the way the server would answer. */
export function demoVote(trip: Trip, homeId: string, value: VoteValue): Trip {
  return reveal(applyVote(trip, homeId, value));
}

export function demoLateVote(trip: Trip): Trip {
  return reveal({
    ...trip,
    version: trip.version + 1,
    members: trip.members.map((member) => (member.id === LATE.member ? { ...member, voted: trip.homes.length } : member)),
  });
}

function reveal(trip: Trip): Trip {
  const theoDone = trip.members.some((member) => member.id === LATE.member && member.voted >= VOTES.theo!.length);
  return {
    ...trip,
    homes: trip.homes.map((home) => {
      if (!home.votes) return home;
      const at = Number(home.id.split('-')[1]) - 1;
      const votes: Record<string, VoteValue> = { ...home.votes, maya: VOTES.maya![at] ?? STAY };
      if (home.id !== LATE.home || theoDone) votes.theo = VOTES.theo![at] ?? STAY;
      return { ...home, votes };
    }),
  };
}
