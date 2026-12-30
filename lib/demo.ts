import { applyVote } from './rank';
import { STAY, type Home, type Trip, type VoteValue } from './types';

/** Made-up homes with generated photos, so anyone can try the app without a trip, a link or a database. */
const photos = (name: string) => [1, 2, 3].map((n) => `/demo/${name}-${n}.webp`);

const HOMES: Omit<Home, 'id' | 'listingId' | 'url' | 'addedAt' | 'myVote' | 'myVotedAt' | 'votes' | 'lat' | 'lng'>[] = [
  {
    title: 'The Black A-frame',
    kind: 'Cabin',
    area: 'Copper Flats',
    rating: 4.97,
    reviews: 312,
    bedrooms: 2,
    beds: 3,
    baths: 1,
    sleeps: 5,
    blurb: 'A glass-front cabin between the boulders, with a plunge pool and nothing else for a mile. Bring firewood and look up.',
    photos: photos('aframe'),
    note: 'The stars out here!!',
    addedBy: 'theo',
    addedByName: 'Theo',
  },
  {
    title: 'Cedar House on Mirror Lake',
    kind: 'Home',
    area: 'Mirror Lake',
    rating: 4.92,
    reviews: 188,
    bedrooms: 3,
    beds: 5,
    baths: 2,
    sleeps: 8,
    blurb: 'Your own dock, a screened porch with a table for ten, and two kayaks under the stairs.',
    photos: photos('lake'),
    note: null,
    addedBy: 'you',
    addedByName: 'You',
  },
  {
    title: 'Foundry Loft with a Roof Deck',
    kind: 'Loft',
    area: 'Old Foundry',
    rating: 4.88,
    reviews: 540,
    bedrooms: 1,
    beds: 2,
    baths: 1.5,
    sleeps: 4,
    blurb: 'Brick, steel and morning light, four blocks from the night market. The roof deck is all yours.',
    photos: photos('loft'),
    note: null,
    addedBy: 'maya',
    addedByName: 'Maya',
  },
  {
    title: 'Dune Road Bungalow',
    kind: 'Bungalow',
    area: 'Dune Road',
    rating: 4.95,
    reviews: 97,
    bedrooms: 2,
    beds: 3,
    baths: 1,
    sleeps: 6,
    blurb: 'Three minutes to the sand by boardwalk. Rinse off in the outdoor shower, then nap with the doors open.',
    photos: photos('coast'),
    note: 'Outdoor shower, enough said',
    addedBy: 'maya',
    addedByName: 'Maya',
  },
  {
    title: 'Stone Farmhouse in the Vines',
    kind: 'Farm stay',
    area: 'Olive Hill',
    rating: 5,
    reviews: 41,
    bedrooms: 4,
    beds: 6,
    baths: 3,
    sleeps: 10,
    blurb: 'A long kitchen table, copper pans and a tub by the window. The owners leave wine from the rows outside.',
    photos: photos('farm'),
    note: null,
    addedBy: 'you',
    addedByName: 'You',
  },
];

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
    lat: null,
    lng: null,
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
