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
