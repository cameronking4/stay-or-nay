import { openLocal, type Db } from '@/lib/db';
import { migrate } from '@/lib/schema';
import type { Facts } from '@/lib/types';
import { createUser } from '@/lib/users';

export async function testDb(): Promise<Db> {
  const db = await openLocal('memory://');
  await migrate(db);
  return db;
}

export const person = async (db: Db, name: string) => (await createUser(db, name)).user.id;

/** A made-up listing. Nothing in the tests is a real one. */
export function listing(id: string, over: Partial<Facts> = {}): Facts {
  return {
    listingId: id,
    url: `https://www.airbnb.com/rooms/${id}`,
    title: `Home ${id}`,
    kind: 'Cabin',
    area: 'Pine Hollow',
    rating: 4.9,
    reviews: 120,
    bedrooms: 2,
    beds: 3,
    baths: 1.5,
    sleeps: 6,
    blurb: 'A cabin by the water.',
    photos: [`https://a0.muscache.com/im/pictures/${id}.jpg`],
    lat: 45.1,
    lng: -121.2,
    neighborhood: null,
    eat: null,
    station: null,
    ...over,
  };
}

/** The parts of a listing page we read, wrapped in the kind of noise a real one has. */
export function page(over: { title?: string; line?: string; ld?: unknown; extra?: string } = {}): string {
  const {
    title = 'Cedar &amp; Stone Cabin &#x2F; Lake view',
    line = 'Cabin in Pine Hollow · ★4.96 · 2 bedrooms · 3 beds · 1.5 baths',
    extra = '',
  } = over;
  const ld = over.ld ?? {
    '@context': 'https://schema.org',
    '@type': 'VacationRental',
    name: 'Cedar & Stone Cabin / Lake view',
    description:
      'Wake up to the lake.<br /><br />The cabin sits on two quiet acres with a dock, a fire pit and a wood stove. Coffee tastes better on the porch.',
    image: [
      'https://a0.muscache.com/im/pictures/one.jpg?im_w=720',
      'https://a0.muscache.com/im/pictures/two.jpg?im_w=720',
      'https://evil.example/three.jpg',
    ],
    latitude: 45.123,
    longitude: -121.456,
    address: { '@type': 'PostalAddress', addressLocality: 'Pine Hollow' },
    containsPlace: { '@type': 'Accommodation', occupancy: { '@type': 'QuantitativeValue', value: 6 } },
    aggregateRating: { '@type': 'AggregateRating', ratingValue: 4.96, ratingCount: '1,204' },
  };
  return `<!doctype html><html><head>
    <meta property="og:title" content="${line}"/>
    <meta property="og:description" content="${title}"/>
    <meta content="https://a0.muscache.com/im/pictures/one.jpg?im_w=1200" property="og:image"/>
    <script type="application/ld+json" data-x="1">{not json</script>
    <script type="application/ld+json">${JSON.stringify(ld)}</script>${extra}
    </head><body></body></html>`;
}

export type Route = { status?: number; location?: string; body?: string };

/** Answers fetches from a table and records what was asked for. */
export function fakeFetch(routes: Record<string, Route>) {
  const calls: { url: string; init?: RequestInit }[] = [];
  const fetcher = async (url: string, init?: RequestInit) => {
    calls.push({ url, init });
    const route = routes[url];
    if (!route) throw new Error(`no route for ${url}`);
    const { status = 200, location, body = '' } = route;
    return new Response(status === 204 ? null : body, { status, headers: location ? { location } : {} });
  };
  return { fetcher, calls };
}
