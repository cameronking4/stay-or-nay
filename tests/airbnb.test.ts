import { describe, expect, it } from 'vitest';
import {
  bookingUrl,
  clean,
  factsFromPage,
  fetchListing,
  findLinks,
  isAbout,
  parseLink,
  parseShareLine,
  photoUrl,
  readParts,
  resolveShort,
  tidy,
  withContext,
} from '@/lib/airbnb';
import { fakeFetch, page } from './helpers';

const ROOM = 'https://www.airbnb.com/rooms/12345678';

describe('finding links in pasted text', () => {
  it('reads a plain link, with or without the https', () => {
    expect(findLinks(ROOM)).toEqual([ROOM]);
    expect(findLinks('airbnb.com/rooms/12345678')).toEqual(['https://airbnb.com/rooms/12345678']);
  });

  it('reads the text Airbnb puts in a share', () => {
    const shared = 'Cabin in Pine Hollow · ★4.96 · 2 bedrooms · 3 beds · 1.5 baths\nhttps://www.airbnb.com/rooms/12345678?guests=2.';
    expect(findLinks(shared)).toEqual([`${ROOM}?guests=2`]);
  });

  it('keeps several links in order and drops repeats of the same home', () => {
    const text = `(${ROOM}?a=1) and ${ROOM}?a=2, https://abnb.me/AbC123 https://www.airbnb.co.uk/rooms/plus/999888`;
    expect(findLinks(text)).toEqual([
      `${ROOM}?a=1`,
      'https://abnb.me/AbC123',
      'https://www.airbnb.co.uk/rooms/plus/999888',
    ]);
  });

  it('survives a link whose slashes were collapsed by a router', () => {
    expect(findLinks('https:/www.airbnb.com/rooms/12345678')).toEqual([ROOM]);
  });

  it('ignores everything that is not Airbnb', () => {
    expect(findLinks('https://example.com/rooms/12345678 https://notairbnb.com/rooms/1234')).toEqual([]);
    expect(findLinks('https://airbnb.com.evil.example/rooms/12345678')).toEqual([]);
    expect(findLinks('hello')).toEqual([]);
  });
});

describe('text someone sends', () => {
  it('keeps what they typed, minus the invisible parts', () => {
    expect(tidy(' Under <$300 a night,\n>2 baths\u202e ', 140)).toBe('Under <$300 a night, >2 baths');
    expect(tidy('\u200b \n', 140)).toBeNull();
  });

  it('never cuts an emoji in half', () => {
    for (let max = 5; max < 12; max++) expect(tidy('😀'.repeat(20), max)?.isWellFormed()).toBe(true);
    expect(tidy('broken \ud83d half', 140)?.isWellFormed()).toBe(true);
  });

  it('sends the words around a link unless there are too many', () => {
    expect(withContext(`Look ${ROOM}`, ROOM)).toBe(`Look ${ROOM}`);
    expect(withContext(`${'x'.repeat(5_000)} ${ROOM}`, ROOM)).toBe(ROOM);
  });

  it('is quick about nonsense', () => {
    const start = performance.now();
    findLinks(`airbnb.com/${')'.repeat(39_900)}a`);
    findLinks('a.'.repeat(20_000));
    findLinks('a'.repeat(40_000));
    parseShareLine(`${'1'.repeat(4_000)} · ${'a '.repeat(2_000)}`);
    for (const name of ['<'.repeat(59_000), '<a'.repeat(29_000), '&'.repeat(59_000), ' '.repeat(59_000)]) {
      factsFromPage('1', { ogDescription: 'x', jsonLd: [JSON.stringify({ '@type': 'VacationRental', name, description: name })] });
    }
    expect(performance.now() - start).toBeLessThan(1_000);
  });
});

describe('reading a link', () => {
  it('takes the id, dates and group size', () => {
    expect(parseLink(`${ROOM}?check_in=2027-03-05&check_out=2027-03-08&adults=4&children=1`)).toEqual({
      kind: 'listing',
      id: '12345678',
      checkIn: '2027-03-05',
      checkOut: '2027-03-08',
      guests: 5,
    });
  });

  it('drops dates that are impossible or backwards, and the default of one adult', () => {
    const none = { checkIn: null, checkOut: null, guests: null };
    expect(parseLink(`${ROOM}?check_in=2027-02-30&check_out=2027-03-08&adults=1`)).toMatchObject(none);
    expect(parseLink(`${ROOM}?check_in=2027-03-08&check_out=2027-03-05`)).toMatchObject(none);
  });

  it('knows short links, experiences and other pages', () => {
    expect(parseLink('https://abnb.me/AbC?x=1')).toEqual({ kind: 'short', url: 'https://abnb.me/AbC' });
    expect(parseLink('https://www.airbnb.de/l/Ab_9')).toEqual({ kind: 'short', url: 'https://www.airbnb.com/l/Ab_9' });
    expect(parseLink('https://www.airbnb.com/slink/Ab9')).toEqual({ kind: 'short', url: 'https://www.airbnb.com/slink/Ab9' });
    expect(parseLink('https://www.airbnb.com/experiences/55')).toEqual({ kind: 'other', what: 'experience' });
    expect(parseLink('https://www.airbnb.com/s/Paris/homes')).toEqual({ kind: 'other', what: 'page' });
    expect(parseLink('https://example.com/rooms/12345678')).toBeNull();
    expect(parseLink('not a url')).toBeNull();
  });

  it('builds a booking link that carries the trip', () => {
    expect(bookingUrl('55', { checkIn: '2027-03-05', checkOut: '2027-03-08', guests: 4 })).toBe(
      'https://www.airbnb.com/rooms/55?check_in=2027-03-05&check_out=2027-03-08&adults=4',
    );
    expect(bookingUrl('55', { checkIn: null, checkOut: null, guests: null })).toBe('https://www.airbnb.com/rooms/55');
  });
});

describe('reading the share line', () => {
  it('handles the usual shape', () => {
    expect(parseShareLine('Cabin in Pine Hollow · ★4.96 · 2 bedrooms · 3 beds · 1.5 baths')).toEqual({
      kind: 'Cabin',
      area: 'Pine Hollow',
      rating: 4.96,
      bedrooms: 2,
      beds: 3,
      baths: 1.5,
    });
  });

  it('handles studios, new listings, shared and half baths, and British wording', () => {
    expect(parseShareLine('Loft in Leeds · ★New · Studio · 1 bed · 1 shared bathroom')).toMatchObject({
      rating: null,
      bedrooms: 0,
      beds: 1,
      baths: 1,
    });
    expect(parseShareLine('Room in Oslo · 1 bedroom · 1 bed · Half-bath')).toMatchObject({ bedrooms: 1, baths: 0.5 });
    expect(parseShareLine('Barn in Sant Pere · ★4,8 · 3 bedrooms · 5 beds · 2 private baths')).toMatchObject({
      rating: 4.8,
      baths: 2,
    });
  });

  it('returns nothing rather than guessing', () => {
    expect(parseShareLine('Look at this place!')).toEqual({
      kind: null,
      area: null,
      rating: null,
      bedrooms: null,
      beds: null,
      baths: null,
    });
  });
});

describe('reading a listing page', () => {
  it('collects the facts', () => {
    const facts = factsFromPage('12345678', readParts(page()));
    expect(facts).toEqual({
      listingId: '12345678',
      url: ROOM,
      title: 'Cedar & Stone Cabin / Lake view',
      kind: 'Cabin',
      area: 'Pine Hollow',
      rating: 4.96,
      reviews: 1204,
      bedrooms: 2,
      beds: 3,
      baths: 1.5,
      sleeps: 6,
      blurb:
        'Wake up to the lake. The cabin sits on two quiet acres with a dock, a fire pit and a wood stove. Coffee tastes better on the porch.',
      photos: ['https://a0.muscache.com/im/pictures/one.jpg', 'https://a0.muscache.com/im/pictures/two.jpg'],
      lat: 45.123,
      lng: -121.456,
      neighborhood: null,
      eat: null,
      station: null,
    });
  });

  it('works from the meta tags alone', () => {
    const facts = factsFromPage('1', readParts(page({ ld: { '@type': 'Organization' } })));
    expect(facts).toMatchObject({
      title: 'Cedar & Stone Cabin / Lake view',
      photos: ['https://a0.muscache.com/im/pictures/one.jpg'],
      sleeps: null,
    });
  });

  it('gives up on a page that is not a listing', () => {
    expect(factsFromPage('1', readParts('<html><title>Are you human?</title></html>'))).toBeNull();
  });

  it('never trusts odd values', () => {
    const facts = factsFromPage('1', {
      ogTitle: 'Cabin in X\u202eevil · ★9.9',
      ogDescription: '<img src=x onerror=alert(1)>Nice\u0000 place',
      ogImage: 'javascript:alert(1)',
      jsonLd: ['{"@type":"VacationRental","latitude":"999","image":{"url":"http://a0.muscache.com/a.jpg"},"aggregateRating":{"ratingValue":"77"}}'],
    });
    expect(facts).toMatchObject({ title: 'Nice place', rating: null, lat: null, photos: [] });
  });

  it('notices tags that belong to a different home', () => {
    const ogUrl = 'https://www.airbnb.com/rooms/12345678';
    const rental = (id: string) => [JSON.stringify({ '@type': 'VacationRental', identifier: btoa(`DemandStayListing:${id}`) })];
    expect(isAbout('12345678', { ogUrl, jsonLd: rental('12345678') })).toBe(true);
    expect(isAbout('12345678', { ogUrl })).toBe(true);
    expect(isAbout('12345678', { ogUrl, jsonLd: rental('87654321') })).toBe(false);
    expect(isAbout('87654321', { ogUrl, jsonLd: rental('87654321') })).toBe(false);
    expect(isAbout('12345678', {})).toBe(false);
  });

  it('only accepts photos from the Airbnb image host', () => {
    expect(photoUrl('https://a0.muscache.com/im/pictures/x.jpg?im_w=720')).toBe('https://a0.muscache.com/im/pictures/x.jpg');
    expect(photoUrl('https://a0.muscache.com.evil.example/x.jpg')).toBeNull();
    expect(photoUrl('https://evilmuscache.com/x.jpg')).toBeNull();
    expect(photoUrl(42)).toBeNull();
    expect(photoUrl(`https://a0.muscache.com/${'x'.repeat(400)}.jpg`)).toBeNull();
  });

  it('cuts long text at a sentence', () => {
    const long = `${'A very calm sentence about the garden and the light. '.repeat(20)}`;
    const facts = factsFromPage('1', { ogDescription: 'Garden flat', jsonLd: [JSON.stringify({ '@type': 'VacationRental', description: long })] });
    expect(facts?.blurb?.length).toBeLessThanOrEqual(320);
    expect(facts?.blurb).toMatch(/light\.$/);
    expect(clean('x'.repeat(50), 10)).toBe('xxxxxxx...');
  });
});

describe('asking Airbnb', () => {
  it('sends one honest request and reads the answer', async () => {
    const { fetcher, calls } = fakeFetch({ [ROOM]: { body: page() } });
    const result = await fetchListing('12345678', fetcher);
    expect(result).toMatchObject({ ok: true, facts: { title: 'Cedar & Stone Cabin / Lake view' } });
    expect(calls).toHaveLength(1);
    expect(new Headers(calls[0]?.init?.headers).get('user-agent')).toContain('StayOrNay');
  });

  it('tells a removed home from a refusal', async () => {
    const gone = (route: object) => fetchListing('12345678', fakeFetch({ [ROOM]: route }).fetcher);
    expect(await gone({ status: 410 })).toEqual({ ok: false, why: 'gone' });
    expect(await gone({ status: 302, location: '/s/homes' })).toEqual({ ok: false, why: 'gone' });
    expect(await gone({ status: 403 })).toEqual({ ok: false, why: 'unreachable' });
    expect(await gone({ status: 429 })).toEqual({ ok: false, why: 'unreachable' });
    expect(await gone({ body: '<html>challenge</html>' })).toEqual({ ok: false, why: 'unreachable' });
    expect(await fetchListing('12345678', fakeFetch({}).fetcher)).toEqual({ ok: false, why: 'unreachable' });
  });

  it('follows a redirect to the same home, and no further than that', async () => {
    const { fetcher } = fakeFetch({
      [ROOM]: { status: 302, location: `${ROOM}?locale=en` },
      [`${ROOM}?locale=en`]: { body: page() },
    });
    expect((await fetchListing('12345678', fetcher)).ok).toBe(true);
    const away = fakeFetch({ [ROOM]: { status: 302, location: 'https://evil.example/rooms/12345678' } });
    expect(await fetchListing('12345678', away.fetcher)).toEqual({ ok: false, why: 'unreachable' });
    expect(away.calls).toHaveLength(1);
  });

  it('opens short links without leaving Airbnb', async () => {
    const { fetcher, calls } = fakeFetch({
      'https://abnb.me/AbC': { status: 301, location: 'https://www.airbnb.com/l/zz' },
      'https://www.airbnb.com/l/zz': { status: 302, location: '/rooms/12345678?check_in=2027-03-05&check_out=2027-03-08' },
    });
    expect(await resolveShort({ kind: 'short', url: 'https://abnb.me/AbC' }, fetcher)).toMatchObject({
      id: '12345678',
      checkIn: '2027-03-05',
    });
    // The listing itself isn't fetched just to learn its id.
    expect(calls).toHaveLength(2);

    const trap = fakeFetch({ 'https://abnb.me/AbC': { status: 301, location: 'http://169.254.169.254/latest' } });
    expect(await resolveShort({ kind: 'short', url: 'https://abnb.me/AbC' }, trap.fetcher)).toBeNull();
    expect(trap.calls).toHaveLength(1);
  });

  it('stops following redirects that go in circles', async () => {
    const loop = fakeFetch({ 'https://abnb.me/AbC': { status: 301, location: 'https://abnb.me/AbC' } });
    expect(await resolveShort({ kind: 'short', url: 'https://abnb.me/AbC' }, loop.fetcher)).toBeNull();
    expect(loop.calls.length).toBeLessThanOrEqual(5);
  });
});
