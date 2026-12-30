export const NAY = 1;
export const STAY = 2;
export const STAR = 3;

/** 0 means "hasn't swiped yet". */
export type VoteValue = 0 | 1 | 2 | 3;

/** What we know about a listing. Everything except the id, url and title can be missing. */
export type Facts = {
  listingId: string;
  url: string;
  title: string;
  kind: string | null;
  area: string | null;
  rating: number | null;
  reviews: number | null;
  /** 0 means a studio. */
  bedrooms: number | null;
  beds: number | null;
  baths: number | null;
  sleeps: number | null;
  blurb: string | null;
  photos: string[];
  lat: number | null;
  lng: number | null;
} & Where;

/** What's around a spot. As exact as Airbnb makes it, so give or take 150 m. */
export type Area = {
  /** Names this part of town could go by, most likely first. */
  parts: Part[];
  /** Restaurants, cafes and bars within a ten minute walk. */
  eat: number;
  /** The nearest station you could walk to. */
  station: string | null;
  map: AreaMap;
};

export type Part = { name: string; away: number };

/** SVG paths around the pin, which sits at 0,0. In quarter pixels, so 4 is 1px on the card. */
export type AreaMap = {
  /** Metres per pixel. */
  scale: number;
  water: string;
  green: string;
  sand: string;
  runway: string;
  /** Small streets, only close to the pin. */
  street: string;
  road: string;
  highway: string;
  labels: MapLabel[];
};

/** In pixels from the pin. */
export type MapLabel = { text: string; x: number; y: number; kind: 'big' | 'small' | 'water' | 'green' };

/** An area as one home sees it. */
export type HomeArea = Where & { map: AreaMap };

/** What the map told us about a home. All null when we have no spot, or the map didn't answer. */
export type Where = {
  /** The part of town. Null when the town says it all. */
  neighborhood: string | null;
  eat: number | null;
  station: string | null;
};

export type Stay = {
  checkIn: string | null;
  checkOut: string | null;
  guests: number | null;
};

export type Member = {
  id: string;
  name: string;
  owner: boolean;
  /** How many of the trip's homes they have swiped on. */
  voted: number;
};

export type Home = Facts & {
  id: string;
  note: string | null;
  addedBy: string;
  addedByName: string;
  addedAt: string;
  myVote: VoteValue;
  myVotedAt: string | null;
  /** Everyone's votes by member id. Null until you have swiped, so nobody gets nudged. */
  votes: Record<string, VoteValue> | null;
};

/** What a member of the trip sees. */
export type Trip = Stay & {
  id: string;
  version: number;
  /** The name someone typed, or null. */
  name: string | null;
  /** The name to show. Falls back to the area most of the homes are in. */
  title: string;
  ownerId: string;
  winnerId: string | null;
  me: string;
  members: Member[];
  homes: Home[];
};

/** What someone sees before they join. No votes, no listing details. */
export type Invite = {
  id: string;
  title: string;
  checkIn: string | null;
  checkOut: string | null;
  from: string;
  members: string[];
  homes: number;
  photos: string[];
};

export type TripSummary = {
  id: string;
  title: string;
  checkIn: string | null;
  checkOut: string | null;
  members: number;
  homes: number;
  /** Homes you haven't swiped on yet. */
  left: number;
  photo: string | null;
  winner: string | null;
};

export type User = { id: string; name: string };
