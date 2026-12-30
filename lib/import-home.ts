/** Turns pasted text into a home, trying the best source first. */
import {
  factsFromPage,
  fetchListing,
  findLinks,
  isAbout,
  listingUrl,
  parseLink,
  parseShareLine,
  resolveShort,
  tidy,
  type PageParts,
} from './airbnb';
import { located, NOWHERE } from './areas';
import type { Db } from './db';
import { AppError } from './errors';
import { LIMITS } from './limits';
import type { Facts, Stay } from './types';

const FRESH = `interval '7 days'`;

export type ImportInput = {
  /** A link, or whatever Airbnb's share sheet sent along with one. */
  text: string;
  /** Sent by the bookmarklet, which reads the page in the person's own browser. */
  page?: PageParts;
  /** What someone typed when Airbnb didn't answer. */
  manual?: { title: string; area?: string };
};

export type Imported = { facts: Facts; stay: Stay };

type Fetch = Parameters<typeof fetchListing>[1];

export async function importHome(db: Db, input: ImportInput, fetcher?: Fetch): Promise<Imported> {
  const [url] = findLinks(input.text);
  let link = url ? parseLink(url) : null;
  if (!link) throw new AppError('no_link', 422, "That doesn't look like an Airbnb link.");
  if (link.kind === 'short') {
    link = await resolveShort(link, fetcher);
    if (!link) {
      throw new AppError('short_link', 422, "That short link didn't open. Open the home on Airbnb and copy its full link.");
    }
  }
  if (link.kind === 'other' && link.what === 'experience') {
    throw new AppError('not_a_home', 422, "That's an Airbnb experience, not a home.");
  }
  if (link.kind !== 'listing') {
    throw new AppError('not_a_home', 422, "That link doesn't go to a home. Open one and copy its link.");
  }

  const { id, checkIn, checkOut, guests } = link;
  const stay = { checkIn, checkOut, guests };

  // Used for this trip only and never cached, because the person's browser could send anything.
  const fromBrowser = input.page && isAbout(id, input.page) ? factsFromPage(id, input.page) : null;
  if (fromBrowser) return { facts: await located(db, fromBrowser), stay };

  const known = await cached(db, id);
  if (known?.fresh) return { facts: await located(db, known.facts), stay };

  const result = await fetchListing(id, fetcher);
  if (result.ok) {
    const facts = await located(db, result.facts);
    await remember(db, facts);
    return { facts, stay };
  }
  if (result.why === 'gone') throw new AppError('gone', 422, 'Airbnb says this home is no longer listed.');
  if (known) return { facts: known.facts, stay };

  const line = parseShareLine(input.text);
  const typed = input.manual ? tidy(input.manual.title, LIMITS.title) : null;
  if (typed) {
    const neighborhood = tidy(input.manual?.area ?? '', LIMITS.area);
    return { facts: { ...EMPTY, ...line, listingId: id, url: listingUrl(id), title: typed, neighborhood }, stay };
  }
  throw new AppError('needs_name', 422, "Airbnb didn't answer. Give it a name and it still goes on the list.", {
    listingId: id,
    guess: line.kind && line.area ? `${line.kind} in ${line.area}` : '',
  });
}

const EMPTY: Omit<Facts, 'listingId' | 'url' | 'title'> = {
  kind: null,
  area: null,
  rating: null,
  reviews: null,
  bedrooms: null,
  beds: null,
  baths: null,
  sleeps: null,
  blurb: null,
  photos: [],
  lat: null,
  lng: null,
  ...NOWHERE,
};

async function cached(db: Db, id: string): Promise<{ facts: Facts; fresh: boolean } | null> {
  const [row] = await db.query<{ facts: Facts; fresh: boolean }>(
    `select facts, fetched_at > now() - ${FRESH} as fresh from listings where listing_id = $1`,
    [id],
  );
  return row ?? null;
}

const remember = (db: Db, facts: Facts) =>
  db.query(
    `insert into listings (listing_id, facts) values ($1, $2)
     on conflict (listing_id) do update set facts = excluded.facts, fetched_at = now()`,
    [facts.listingId, JSON.stringify(facts)],
  );
