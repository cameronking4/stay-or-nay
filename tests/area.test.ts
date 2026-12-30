import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { drawArea, pickPart, spotOf } from '@/lib/area';
import { areaOf, located } from '@/lib/areas';
import type { Db } from '@/lib/db';
import { offset, pickLabels } from '@/lib/map-labels';
import type { MapLabel } from '@/lib/types';
import { fakeMap, TILES, type Thing } from './fake-map';
import { listing, testDb } from './helpers';

/** A made-up city. One hundredth of a degree is about 1.1 km north and 0.9 km east. */
const HOME = { lat: 34.05, lng: -118.25 };
const at = (north: number, east: number): [number, number] => [HOME.lat + north / 111_320, HOME.lng + east / (111_320 * Math.cos((HOME.lat * Math.PI) / 180))];
const place = (kind: string, name: string, north: number, east: number, rank = 12): Thing => ({ layer: 'place', class: kind, name, rank, at: at(north, east) });
const cafe = (name: string, north: number, east: number, kind = 'cafe'): Thing => ({ layer: 'poi', class: kind, subclass: kind, name, at: at(north, east) });

const CITY: Thing[] = [
  place('city', 'Big City', 3_000, -4_000, 1),
  place('suburb', 'Harbor', 1_200, 300),
  place('quarter', 'Mill Row', -1_100, 200),
  place('neighbourhood', 'Lantern Hill', -300, 1_400),
  place('suburb', 'Far Side', 6_000, 0),
];

beforeEach(() => vi.stubEnv('MAP_TILES_URL', TILES));
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

const names = async (things: Thing[]) => (await drawArea(HOME.lat, HOME.lng, fakeMap(things))).parts.map((part) => part.name);

describe('naming the part of town', () => {
  it('puts the likeliest name first and leaves out the far ones', async () => {
    expect(await names(CITY)).toEqual(['Harbor', 'Mill Row', 'Lantern Hill']);
  });

  it("goes by the listing's own words when two are about as close", async () => {
    const { parts } = await drawArea(HOME.lat, HOME.lng, fakeMap(CITY));
    expect(pickPart(parts, 'Sunny loft')).toBe('Harbor');
    expect(pickPart(parts, 'Sunny loft in MILL ROW')).toBe('Mill Row');
    // Too far to be true.
    expect(pickPart(parts, 'Steps from Lantern Hill')).toBe('Harbor');
    expect(pickPart([], 'Sunny loft in Mill Row')).toBeNull();
  });

  it('says nothing in the middle of a small town', async () => {
    expect(await names([...CITY.slice(1), place('town', 'Little Town', 200, 0)])).toEqual([]);
  });

  it("still names a part of a big city's downtown", async () => {
    expect((await names([...CITY.slice(1), place('city', 'Big City', 200, 0, 1)]))[0]).toBe('Harbor');
  });

  it('ignores a lone subdivision in the countryside', async () => {
    expect(await names([place('town', 'Little Town', 5_000, 0), place('neighbourhood', 'Rancho Estates', 300, 0)])).toEqual([]);
  });

  it('prefers the name of a quarter to a block number', async () => {
    const things = [place('neighbourhood', 'Kita 2', 80, 0), place('neighbourhood', 'Kita 3', 400, 0), place('quarter', 'Kita', 300, 0)];
    expect((await names(things))[0]).toBe('Kita');
  });
});

describe("what's nearby", () => {
  it('counts what you could walk to, once each', async () => {
    const things = [cafe('A', 100, 0), cafe('B', 0, -500, 'restaurant'), cafe('C', 640, 0, 'bar'), cafe('Too far', 700, 0), cafe('Bank', 50, 50, 'bank')];
    // The home sits near a corner, so four tiles repeat the same places.
    expect((await drawArea(HOME.lat, HOME.lng, fakeMap(things))).eat).toBe(3);
  });

  it('finds the nearest station and drops the word station', async () => {
    const train = (name: string, north: number): Thing => ({ layer: 'poi', class: 'railway', subclass: 'station', name, at: at(north, 0) });
    const { station } = await drawArea(HOME.lat, HOME.lng, fakeMap([train('Harbor railway station', 700), train('Mill Row (Red Line)', -400), train('Too Far', 1_500)]));
    expect(station).toBe('Mill Row');
  });
});

describe('the drawing', () => {
  const sea: Thing = { layer: 'water', class: 'ocean', shape: [at(-500, -90_000), at(-500, 90_000), at(-90_000, 90_000), at(-90_000, -90_000)] };
  const road: Thing = { layer: 'transportation', class: 'primary', line: [at(300, -90_000), at(300, 0), at(301, 40), at(300, 90_000)] };
  const lane: Thing = { layer: 'transportation', class: 'minor', line: [at(0, -9_000), at(0, 0), at(0, 9_000)] };

  it('keeps shapes inside the frame, in whole numbers', async () => {
    const { map } = await drawArea(HOME.lat, HOME.lng, fakeMap([...CITY, sea, road, lane]));
    expect(map.scale).toBe(15);
    for (const path of [map.water, map.road, map.street]) expect(path).toMatch(/^(?:M-?\d+ -?\d+l(?:-?\d+ -?\d+ ?)+z?)+$/);
    // The shore is 500 m south of the pin: 33 px, or 133 quarter pixels.
    const ys = [...map.water.matchAll(/M-?\d+ (-?\d+)/g)].map((match) => Number(match[1]));
    expect(Math.min(...ys.map(Math.abs))).toBeGreaterThanOrEqual(130);
    expect(Math.max(...ys.map(Math.abs))).toBeLessThanOrEqual(428 * 4);
  });

  it('draws wider where there are few names', async () => {
    const { map } = await drawArea(HOME.lat, HOME.lng, fakeMap([place('town', 'Little Town', 5_000, 0), place('village', 'Smaller', -5_000, 2_000)]));
    expect(map.scale).toBe(48);
    expect(map.labels.map((label) => label.text)).toEqual(['Little Town', 'Smaller']);
  });

  it('is polite to the map server', async () => {
    const map = fakeMap(CITY);
    await drawArea(HOME.lat, HOME.lng, map);
    expect(map.most()).toBeLessThanOrEqual(4);
    expect(map.asked.length).toBeLessThan(30);
    expect(new Set(map.asked.map(({ url }) => url)).size).toBe(map.asked.length);
    expect(map.asked.every(({ agent }) => agent.startsWith('StayOrNay/'))).toBe(true);
  });

  it('crosses the date line', async () => {
    const { map } = await drawArea(-16.78, 179.999, fakeMap([{ layer: 'place', class: 'town', name: 'Over There', at: [-16.78, -179.99] }]));
    expect(map.labels[0]).toMatchObject({ text: 'Over There' });
    expect(map.labels[0]!.x).toBeGreaterThan(0);
  });

  it("gives up on spots that can't be", async () => {
    await expect(drawArea(90, 0, fakeMap([]))).rejects.toThrow('no map');
    await expect(drawArea(Number.NaN, 0, fakeMap([]))).rejects.toThrow('no map');
    await expect(drawArea(HOME.lat, HOME.lng, fakeMap([], { broken: true }))).rejects.toThrow('500');
  });
});

describe('keeping areas', () => {
  let db: Db;
  beforeAll(async () => {
    db = await testDb();
  });

  it('draws a spot once and names it per home', async () => {
    const map = fakeMap(CITY);
    const first = await areaOf(db, listing('1', { ...HOME, title: 'Loft' }), map);
    const asked = map.asked.length;
    const second = await areaOf(db, listing('2', { lat: HOME.lat + 0.0002, lng: HOME.lng, title: 'Loft on Mill Row' }), map);
    expect(map.asked.length).toBe(asked);
    expect([first?.neighborhood, second?.neighborhood]).toEqual(['Harbor', 'Mill Row']);
    expect(second?.map).toEqual(JSON.parse(JSON.stringify(first?.map)));
    expect(spotOf(HOME.lat, HOME.lng)).toBe('1:34.050,-118.250');
  });

  it('never lets a missing map hold up a home, and tries again later', async () => {
    const facts = listing('1', { lat: 34.2, lng: HOME.lng });
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    expect(await located(db, facts, fakeMap([], { broken: true }))).toEqual(facts);
    const diner: Thing = { layer: 'poi', class: 'restaurant', name: 'Diner', at: [34.2, HOME.lng] };
    expect(await located(db, facts, fakeMap([diner]))).toMatchObject({ neighborhood: null, eat: 1 });
  });

  it('leaves homes alone when there is no spot, or no maps', async () => {
    const map = fakeMap(CITY);
    expect(await areaOf(db, listing('1', { lat: null }), map)).toBeNull();
    vi.stubEnv('MAP_TILES_URL', 'off');
    expect(await areaOf(db, listing('1', HOME), map)).toBeNull();
    expect(map.asked).toEqual([]);
  });
});

describe('labels on a card', () => {
  const label = (text: string, x: number, y: number, kind: MapLabel['kind'] = 'small'): MapLabel => ({ text, x, y, kind });
  const view = { width: 300, height: 200, zoom: 1 };
  const shown = (labels: MapLabel[], ...rest: [{ x: number; y: number }[]?]) => pickLabels(labels, view, rest[0] ?? []).map(({ text }) => text);

  it('keeps names apart, off the pin, and on the map', () => {
    expect(shown([label('First', 0, 60), label('Under it', 10, 64), label('On the pin', 0, 0), label('Cut off at the edge', 140, 60), label('Clear', 0, -60)])).toEqual(['First', 'Clear']);
  });

  it('makes room for other homes', () => {
    expect(shown([label('Taken', 60, 60)], [{ x: 62, y: 58 }])).toEqual([]);
  });

  it('measures how far apart two homes are', () => {
    const { x, y } = offset({ lat: 34, lng: -118 }, { lat: 34.01, lng: -118.01 }, 10);
    expect([Math.round(x), Math.round(y)]).toEqual([-92, -111]);
    expect(offset({ lat: 0, lng: 179.99 }, { lat: 0, lng: -179.99 }, 10).x).toBeCloseTo(222.6, 0);
  });
});
