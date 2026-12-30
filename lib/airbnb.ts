/**
 * Reads the public link preview of an Airbnb listing: the same title, photos and
 * structured data a chat app shows when you paste the link into it.
 *
 * It asks for one page when a person pastes one link, says who it is in the
 * user agent, and takes no for an answer. If Airbnb doesn't respond, the caller
 * falls back to the share text or to what the person types in.
 */
import { stayDates } from './dates';
import { LIMITS } from './limits';
import type { Facts, Stay } from './types';

export type ListingLink = Stay & { kind: 'listing'; id: string };
export type ShortLink = { kind: 'short'; url: string };
export type OtherLink = { kind: 'other'; what: 'experience' | 'page' };
export type AirbnbLink = ListingLink | ShortLink | OtherLink;

/** What the page says about itself. The bookmarklet sends the same fields. */
export type PageParts = {
  ogUrl?: string | null;
  ogTitle?: string | null;
  ogDescription?: string | null;
  ogImage?: string | null;
  jsonLd?: string[];
};

type Fetch = (url: string, init?: RequestInit) => Promise<Response>;

const UA = 'StayOrNay/1.0 (link preview)';
const MAX_BYTES = 2_500_000;
const TIMEOUT_MS = 9_000;
const MAX_HOPS = 5;

const AIRBNB_HOST = /^(?:[a-z0-9-]+\.)?airbnb\.(?:[a-z]{2,3}|co\.[a-z]{2}|com\.[a-z]{2})$/;
const SHORT_HOSTS = new Set(['abnb.me', 'www.abnb.me', 'airbnb.app.link']);
const LINK =
  /(?<![a-z0-9.-])(?:https?:\/{1,2})?(?:[a-z0-9-]+\.)*(?:airbnb\.(?:com?\.[a-z]{2}|[a-z]{2,3})|abnb\.me|airbnb\.app\.link)\/[^\s<>"'`\\]*/gi;

export const listingUrl = (id: string) => `https://www.airbnb.com/rooms/${id}`;

/** The link to book from, with the trip's dates and group size filled in. */
export function bookingUrl(id: string, stay: Stay): string {
  const url = new URL(listingUrl(id));
  if (stay.checkIn && stay.checkOut) {
    url.searchParams.set('check_in', stay.checkIn);
    url.searchParams.set('check_out', stay.checkOut);
  }
  if (stay.guests) url.searchParams.set('adults', String(stay.guests));
  return url.toString();
}

/** Airbnb's own embed. It loads in the visitor's browser, so it works even when Airbnb won't answer our server. */
export const embedUrl = (id: string) =>
  `https://www.airbnb.com/embeddable/home?id=${id}&view=home&hide_price=true&hide_reviews=true`;

/** What to send with a link. Airbnb's share text describes the home, so keep it when it's a sensible size. */
export const withContext = (text: string, url: string) => (text.length <= 4_000 ? text : url);

/** Every Airbnb link in a blob of text, in order, without repeats. */
export function findLinks(text: string): string[] {
  const seen = new Set<string>();
  const found: string[] = [];
  for (const match of text.slice(0, 40_000).matchAll(LINK)) {
    const raw = match[0].replace(/[).,;:!?\]}]{1,10}$/, '');
    const url = raw.replace(/^(?:https?:\/{1,2})?/i, 'https://');
    const link = parseLink(url);
    if (!link) continue;
    const key = link.kind === 'listing' ? link.id : url;
    if (seen.has(key)) continue;
    seen.add(key);
    found.push(url);
  }
  return found;
}

export function parseLink(value: string): AirbnbLink | null {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return null;
  }
  const host = url.hostname.toLowerCase();
  if (SHORT_HOSTS.has(host)) return { kind: 'short', url: `https://${host}${url.pathname}` };
  if (!AIRBNB_HOST.test(host)) return null;

  const room = url.pathname.match(/\/(?:rooms|luxury\/listing)\/(?:plus\/)?(\d{3,25})(?:\/|$)/);
  if (room?.[1]) return { kind: 'listing', id: room[1], ...stayFrom(url.searchParams) };
  if (/^\/(?:l|h|slink)\/[\w-]+/.test(url.pathname)) return { kind: 'short', url: `https://www.airbnb.com${url.pathname}` };
  if (url.pathname.includes('/experiences/')) return { kind: 'other', what: 'experience' };
  return { kind: 'other', what: 'page' };
}

function stayFrom(query: URLSearchParams): Stay {
  const first = (...names: string[]) => names.map((name) => query.get(name)).find(Boolean) ?? null;
  const people = Number(first('adults') ?? 0) + Number(first('children') ?? 0) || Number(first('guests') ?? 0);
  return {
    ...stayDates(first('check_in', 'checkin'), first('check_out', 'checkout')),
    // Airbnb adds adults=1 to links by default, so 1 tells us nothing.
    guests: Number.isInteger(people) && people > 1 && people <= LIMITS.guests ? people : null,
  };
}

/** Follows a short link until it names a listing. Never leaves Airbnb's own hosts. */
export async function resolveShort(link: ShortLink, fetcher: Fetch = fetch): Promise<AirbnbLink | null> {
  let url = link.url;
  for (let hop = 0; hop < MAX_HOPS; hop++) {
    const response = await get(url, fetcher);
    if (!response) return null;
    if (response.status < 300 || response.status >= 400) {
      const html = response.ok ? await readText(response) : '';
      const canonical = html.match(/<link[^>]+rel="canonical"[^>]+href="([^"]+)"/i)?.[1];
      const parsed = canonical ? parseLink(decode(canonical)) : null;
      return parsed?.kind === 'listing' ? parsed : null;
    }
    await response.body?.cancel();
    const next = response.headers.get('location');
    if (!next) return null;
    url = new URL(next, url).toString();
    const parsed = parseLink(url);
    if (!parsed) return null;
    if (parsed.kind === 'listing') return parsed;
  }
  return null;
}

export type FetchResult = { ok: true; facts: Facts } | { ok: false; why: 'gone' | 'unreachable' };

export async function fetchListing(id: string, fetcher: Fetch = fetch): Promise<FetchResult> {
  let url = listingUrl(id);
  for (let hop = 0; hop < MAX_HOPS; hop++) {
    const response = await get(url, fetcher);
    if (!response) return { ok: false, why: 'unreachable' };
    if (response.status === 404 || response.status === 410) return { ok: false, why: 'gone' };
    if (response.status >= 300 && response.status < 400) {
      await response.body?.cancel();
      const next = response.headers.get('location');
      const target = next ? new URL(next, url).toString() : '';
      const parsed = target ? parseLink(target) : null;
      // A listing that was taken down redirects to a search page.
      if (parsed?.kind !== 'listing' || parsed.id !== id) return { ok: false, why: parsed ? 'gone' : 'unreachable' };
      url = target;
      continue;
    }
    if (!response.ok) return { ok: false, why: 'unreachable' };
    const facts = factsFromPage(id, readParts(await readText(response)));
    return facts ? { ok: true, facts } : { ok: false, why: 'unreachable' };
  }
  return { ok: false, why: 'unreachable' };
}

async function get(url: string, fetcher: Fetch): Promise<Response | null> {
  try {
    return await fetcher(url, {
      redirect: 'manual',
      cache: 'no-store',
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: { 'user-agent': UA, accept: 'text/html', 'accept-language': 'en-US,en;q=0.9' },
    });
  } catch {
    return null;
  }
}

async function readText(response: Response): Promise<string> {
  const reader = response.body?.getReader();
  if (!reader) return '';
  const decoder = new TextDecoder();
  let text = '';
  let bytes = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      text += decoder.decode(value, { stream: true });
      if (bytes > MAX_BYTES) {
        await reader.cancel();
        break;
      }
    }
  } catch {
    // A timeout half way through still leaves us the head of the page, which is the part we need.
  }
  return text;
}

/** Pulls the preview tags out of a page. */
export function readParts(html: string): PageParts {
  const meta = (name: string) => {
    const tag = html.match(new RegExp(`<meta[^>]+(?:property|name)="${name}"[^>]*>`, 'i'))?.[0];
    const content = tag?.match(/content="([^"]*)"/i)?.[1];
    return content ? decode(content) : null;
  };
  const jsonLd = [...html.matchAll(/<script[^>]+type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi)].map(
    (match) => match[1] ?? '',
  );
  return {
    ogUrl: meta('og:url'),
    ogTitle: meta('og:title'),
    ogDescription: meta('og:description'),
    ogImage: meta('og:image'),
    jsonLd,
  };
}

/**
 * Airbnb swaps homes without loading a new page, which can leave the first home's tags behind.
 * True when the tags a browser sent really describe this listing.
 */
export function isAbout(id: string, page: PageParts): boolean {
  const named = page.ogUrl ? parseLink(page.ogUrl) : null;
  if (named?.kind !== 'listing' || named.id !== id) return false;
  const key = str(findRental(page.jsonLd ?? [])?.identifier);
  if (!key) return true;
  // The identifier is base64 for "DemandStayListing:12345678".
  let plain = key;
  try {
    plain = atob(key);
  } catch {
    // Not base64. Compare it as it is.
  }
  const listing = plain.match(/(\d{3,25})$/)?.[1];
  return !listing || listing === id;
}

/** Turns the preview into a home, or null when the page wasn't a listing (a challenge page, say). */
export function factsFromPage(id: string, page: PageParts): Facts | null {
  const line = parseShareLine(page.ogTitle ?? '');
  const rental = findRental(page.jsonLd ?? []);
  const title = clean(str(rental?.name) ?? page.ogDescription ?? '', LIMITS.title);
  if (!title) return null;

  const rating = record(rental?.aggregateRating);
  const address = record(rental?.address);
  const place = record(list(rental?.containsPlace)[0]);
  const photos = [...list(rental?.image).map(photoUrl), photoUrl(page.ogImage)];

  return {
    listingId: id,
    url: listingUrl(id),
    title,
    kind: line.kind,
    area: line.area ?? clean(str(address?.addressLocality) ?? '', 80) ?? null,
    rating: within(num(rating?.ratingValue) ?? line.rating, 0.1, 5),
    reviews: within(num(rating?.ratingCount) ?? num(rating?.reviewCount), 1, 100_000),
    bedrooms: line.bedrooms,
    beds: line.beds,
    baths: line.baths,
    sleeps: within(num(record(place?.occupancy)?.value), 1, 50),
    blurb: blurb(str(rental?.description) ?? '', title),
    photos: [...new Set(photos.filter((url) => url !== null))].slice(0, LIMITS.photos),
    lat: within(num(rental?.latitude) ?? num(record(rental?.geo)?.latitude), -90, 90),
    lng: within(num(rental?.longitude) ?? num(record(rental?.geo)?.longitude), -180, 180),
    // The map fills these in.
    neighborhood: null,
    eat: null,
    station: null,
  };
}

/**
 * Reads "Home in Joshua Tree · ★4.96 · 2 bedrooms · 3 beds · 1.5 baths".
 * Airbnb uses it as the page title and puts it in the text of a share.
 */
export function parseShareLine(text: string) {
  const line = text.split(/\r?\n/).find((part) => part.includes('·')) ?? text;
  const find = (pattern: RegExp) => {
    const match = line.match(pattern)?.[1];
    return match === undefined ? null : Number(match.replace(',', '.'));
  };
  const head = (line.split('·')[0] ?? '').trim().match(/^(.{2,40}?) in (.{2,80})$/);
  return {
    kind: clean(head?.[1] ?? '', 40),
    area: clean(head?.[2] ?? '', 80),
    rating: within(find(/★\s?(\d(?:[.,]\d+)?)/), 0.1, 5),
    bedrooms: /·\s*studio\b/i.test(line) ? 0 : within(find(/(\d{1,3}) bedrooms?\b/i), 0, 50),
    beds: within(find(/(\d{1,3}) beds?\b/i), 0, 100),
    baths: /half[- ]bath/i.test(line) ? 0.5 : within(find(/(\d{1,3}(?:[.,]\d{1,2})?) (?:\w{1,20} )?bath(?:room)?s?\b/i), 0, 50),
  };
}

function findRental(blocks: string[]): Record<string, unknown> | null {
  const queue: unknown[] = [];
  for (const block of blocks) {
    try {
      queue.push(JSON.parse(block));
    } catch {
      // Not our problem. Another block may still parse.
    }
  }
  let product: Record<string, unknown> | null = null;
  while (queue.length) {
    const next = queue.shift();
    if (Array.isArray(next)) {
      queue.push(...next);
      continue;
    }
    const node = record(next);
    if (!node) continue;
    const types = list(node['@type']);
    if (types.some((type) => type === 'VacationRental' || type === 'LodgingBusiness')) return node;
    if (types.includes('Product')) product ??= node;
    if (node['@graph']) queue.push(node['@graph']);
  }
  return product;
}

/** Only Airbnb's own image host, and never with the size suffix, so we can ask for the size we need. */
export function photoUrl(value: unknown): string | null {
  const text = str(value) ?? str(record(value)?.url) ?? str(record(value)?.contentUrl);
  if (!text) return null;
  try {
    const url = new URL(text);
    if (url.protocol !== 'https:' || !/^(?:[a-z0-9-]+\.)*muscache\.com$/.test(url.hostname)) return null;
    if (url.pathname.length > 300) return null;
    return `https://${url.hostname}${url.pathname}`;
  } catch {
    return null;
  }
}

/** The first sentence or two of the listing's own description. */
function blurb(html: string, title: string): string | null {
  let text = clean(html, 4_000) ?? '';
  if (text.toLowerCase().startsWith(title.toLowerCase())) text = text.slice(title.length).replace(/^[\s.!,:;-]+/, '');
  if (text.length <= LIMITS.blurb) return text || null;
  const cut = firstChars(text, LIMITS.blurb);
  const stop = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('! '), cut.lastIndexOf('? '));
  if (stop > 80) return cut.slice(0, stop + 1);
  return `${cut.slice(0, cut.lastIndexOf(' ')).replace(/[\s,;:.-]+$/, '')}...`;
}

/** Plain text out of a bit of HTML, on one line, with a cap. Null when nothing is left. */
export const clean = (html: string, max: number) => tidy(decode(html.slice(0, 20_000).replace(/<[^<>]*>/g, ' ')), max);

/** The same for text someone typed, where a < is just a <. */
export function tidy(value: string, max: number): string | null {
  const text = value
    .toWellFormed()
    // Control characters, zero-width characters and direction overrides. Zero-width joiners stay, emoji need them.
    .replace(/[\u0000-\u001f\u007f\u200b\u200c\u200e\u200f\u202a-\u202e\u2060-\u2069\ufeff]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!text) return null;
  return text.length > max ? `${firstChars(text, max - 3).trimEnd()}...` : text;
}

/** Cuts between characters, never through the middle of an emoji. */
const firstChars = (text: string, max: number) => text.slice(0, max).replace(/[\ud800-\udbff]$/, '');

const NAMED: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };

function decode(text: string): string {
  return text.replace(/&(?:#(\d{1,7})|#x([0-9a-f]{1,6})|([a-z]{2,6}));/gi, (whole, dec, hex, name) => {
    if (name) return NAMED[String(name).toLowerCase()] ?? whole;
    const code = dec ? Number(dec) : parseInt(hex, 16);
    return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : ' ';
  });
}

const str = (value: unknown) => (typeof value === 'string' && value.trim() ? value : null);
const list = (value: unknown): unknown[] => (Array.isArray(value) ? value : value == null ? [] : [value]);
const record = (value: unknown) =>
  value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : null;

function num(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null;
  const n = Number(typeof value === 'string' ? value.replace(/,/g, '') : value);
  return Number.isFinite(n) ? n : null;
}

const within = (value: number | null, min: number, max: number) =>
  value !== null && value >= min && value <= max ? value : null;
