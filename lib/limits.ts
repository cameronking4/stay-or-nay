/** One place for every cap, so the client and the server agree on them. */
export const LIMITS = {
  homes: 60,
  members: 24,
  photos: 10,
  tripName: 60,
  userName: 24,
  note: 140,
  title: 120,
  area: 60,
  blurb: 320,
  guests: 30,
  /** Links accepted from one paste. */
  linksPerPaste: 20,
} as const;

/** Fixed windows, counted in Postgres because Vercel functions don't share memory. */
export const RATES = {
  importPerUser: { max: 60, seconds: 600 },
  importPerIp: { max: 200, seconds: 600 },
  tripPerIp: { max: 40, seconds: 3600 },
  /** New anonymous people. Generous, because a whole house can share one address. */
  personPerIp: { max: 120, seconds: 3600 },
  linkPerIp: { max: 30, seconds: 600 },
} as const;
