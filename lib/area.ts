/**
 * Works out what's around a home: the part of town, how much there is to eat, and a small map
 * drawn as plain SVG paths.
 *
 * It all comes from OpenStreetMap, by way of OpenFreeMap's vector tiles. We read a dozen or so of
 * them once per spot, keep what helps you place a home at a glance, and draw it ourselves. That
 * makes a map that weighs less than a photo, follows light and dark, and never tells a map company
 * who is looking at what.
 *
 * Nothing in here touches the database or imports a value from the rest of the app, so
 * `scripts/demo-areas.mjs` can run it as it is.
 */
import { VectorTile, type VectorTileFeature, type VectorTileLayer } from '@mapbox/vector-tile';
import Pbf from 'pbf';
import type { Area, AreaMap, MapLabel, Part } from './types';

/** Goes up when the drawing changes, so old ones aren't reused. */
export const DRAWING = 1;

type Fetch = (url: string, init?: RequestInit) => Promise<Response>;
type Point = [x: number, y: number];
type Place = { name: string; kind: string; x: number; y: number; metres: number; big: boolean };

/** Any tiles in the OpenMapTiles format will do. "off" means no maps. */
const source = () => process.env.MAP_TILES_URL || 'https://tiles.openfreemap.org/planet';
const UA = 'StayOrNay/1.0 (one small map per home)';
/** OpenFreeMap asks apps to stay at four or fewer. */
const AT_ONCE = 4;

const EARTH = 40_075_017;
/** Half the drawing, in pixels. Enough to fill the big half of a card on a laptop, with room to spare. */
const HALF: Point = [620, 420];
/** Paths are in quarter pixels, so they can be whole numbers. */
const FINE = 4;
/** Metres per pixel to try, closest first. */
const SCALES = [15, 22, 32, 48, 72];
/** Small streets are only drawn this close to the pin, in pixels. */
const STREETS = 150;
/** A ten minute walk is about 650 m in a straight line, once there are corners in it. */
const WALK = 650;
/** How far you'd walk to a train. */
const TO_TRAIN = 1_000;

const EAT = new Set(['restaurant', 'cafe', 'bar', 'beer', 'fast_food', 'ice_cream', 'bakery']);
const TRAIN = new Set(['station', 'subway', 'halt', 'light_rail']);

/** One key for every 100 m or so. Airbnb only gives a rough spot anyway. */
export const spotOf = (lat: number, lng: number) => `${DRAWING}:${lat.toFixed(3)},${lng.toFixed(3)}`;

export const hasMaps = () => source() !== 'off';

/** Throws when the tiles can't be read. */
export async function drawArea(lat: number, lng: number, { fetcher = fetch, seconds = 12 }: { fetcher?: Fetch; seconds?: number } = {}): Promise<Area> {
  // Map tiles stretch towards the poles, and nobody has a cabin there.
  if (!(Math.abs(lat) < 78 && Math.abs(lng) <= 180)) throw new Error('no map for this spot');
  const home = project(lat, lng);
  const metres = EARTH * Math.cos((lat * Math.PI) / 180);
  const tiles = await openTiles(home, metres, fetcher, AbortSignal.timeout(seconds * 1_000));

  // The deepest tiles have the shops and the small neighborhoods, but only right around the pin.
  const near = await tiles(TO_TRAIN, 14);
  const places = readPlaces([...(await tiles(9_000, 11)), ...near], home, metres);
  const scale = SCALES.find((mpp) => isPlaced(places, mpp)) ?? SCALES.at(-1)!;
  const base = await tiles([HALF[0] * scale, HALF[1] * scale], 11);
  const streets = scale <= 32 ? await tiles(Math.min(3_300, STREETS * scale), 13) : [];

  return {
    parts: partsOf(places),
    ...nearby(near, home, metres),
    map: draw({ base, streets, places: [...places, ...readPlaces(base, home, metres)], home, metres, scale }),
  };
}

/* ---- tiles ---- */

type Tile = { x: number; y: number; z: number; layers: Record<string, VectorTileLayer> };

async function openTiles(home: Point, metres: number, fetcher: Fetch, signal: AbortSignal) {
  const get = async (url: string) => {
    const response = await fetcher(url, { headers: { 'user-agent': UA }, cache: 'no-store', signal });
    // Open sea has no tile.
    if (!response.ok && response.status !== 404 && response.status !== 204) throw new Error(`map tiles answered ${response.status}`);
    return response;
  };
  const about = (await (await get(source())).json()) as { tiles?: string[] };
  const template = about.tiles?.[0];
  if (!template) throw new Error('map tiles have no address');

  const load = async (z: number, x: number, y: number): Promise<Tile | null> => {
    const n = 2 ** z;
    if (y < 0 || y >= n) return null;
    // Past the date line the numbers start over, but the drawing carries on.
    const column = ((x % n) + n) % n;
    const response = await get(template.replace('{z}', `${z}`).replace('{x}', `${column}`).replace('{y}', `${y}`));
    const bytes = new Uint8Array(await response.arrayBuffer());
    return response.ok && bytes.length ? { x, y, z, layers: new VectorTile(new Pbf(bytes)).layers } : null;
  };

  const seen = new Map<string, Promise<Tile | null>>();
  /** Every tile that touches a box around the home. `reach` is in metres. */
  return async (reach: number | Point, deepest: number): Promise<Tile[]> => {
    const [rx, ry] = typeof reach === 'number' ? [reach, reach] : reach;
    // Shops only exist in the deepest tiles. For anything else, never more than three tiles across.
    let z = deepest;
    while (deepest < 13 && metres / 2 ** z < rx) z--;
    const n = 2 ** z;
    const wanted: [number, number][] = [];
    for (let x = Math.floor((home[0] - rx / metres) * n); x <= Math.floor((home[0] + rx / metres) * n); x++) {
      for (let y = Math.floor((home[1] - ry / metres) * n); y <= Math.floor((home[1] + ry / metres) * n); y++) wanted.push([x, y]);
    }
    const found: (Tile | null)[] = [];
    // One line, four people serving it.
    const line = wanted.entries();
    await Promise.all(
      Array.from({ length: AT_ONCE }, async () => {
        for (const [i, [x, y]] of line) {
          const key = `${z}/${x}/${y}`;
          if (!seen.has(key)) seen.set(key, load(z, x, y));
          found[i] = await seen.get(key)!;
        }
      }),
    );
    return found.filter((tile) => tile !== null);
  };
}

/** Where a spot is on a square map of the world, from 0 to 1 both ways. */
const project = (lat: number, lng: number): Point => [
  (lng + 180) / 360,
  (1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) / 2,
];

function* features(tiles: Tile[], layer: string): Generator<{ tile: Tile; feature: VectorTileFeature; extent: number }> {
  for (const tile of tiles) {
    const found = tile.layers[layer];
    for (let i = 0; i < (found?.length ?? 0); i++) yield { tile, feature: found!.feature(i), extent: found!.extent };
  }
}

/** Turns a tile's own numbers into a distance from the home. `unit` is the width of the world. */
const fromHome = ({ x, y, z }: Tile, extent: number, home: Point, unit: number) => (point: { x: number; y: number }): Point => [
  ((x + point.x / extent) / 2 ** z - home[0]) * unit,
  ((y + point.y / extent) / 2 ** z - home[1]) * unit,
];

const text = (value: unknown) => (typeof value === 'string' && value.trim() ? value.trim() : null);
const nameOf = ({ properties }: VectorTileFeature) => text(properties['name:en']) ?? text(properties['name:latin']) ?? text(properties.name);

/* ---- names ---- */

/** Lower comes first when two names want the same room. */
const PLACES: Record<string, number> = { city: 0, town: 1, suburb: 2, village: 3, quarter: 4, neighbourhood: 5, hamlet: 6 };

function readPlaces(tiles: Tile[], home: Point, metres: number): Place[] {
  const found = new Map<string, Place>();
  for (const { tile, feature, extent } of features(tiles, 'place')) {
    const name = nameOf(feature);
    const kind = String(feature.properties.class);
    const point = feature.loadGeometry()[0]?.[0];
    if (!name || !point || !(kind in PLACES)) continue;
    const [x, y] = fromHome(tile, extent, home, metres)(point);
    const known = found.get(name);
    // The same name often comes twice, once as a suburb and once as a neighborhood.
    if (known && PLACES[known.kind]! <= PLACES[kind]!) continue;
    found.set(name, { name, kind, x, y, metres: Math.hypot(x, y), big: Number(feature.properties.rank ?? 99) <= 8 });
  }
  return [...found.values()];
}

/** How far each kind of name reaches, and how much it counts. A suburb is a name people know. A subdivision, less so. */
const REACH: Record<string, { limit: number; weight: number }> = {
  suburb: { limit: 3_500, weight: 0.6 },
  quarter: { limit: 2_500, weight: 0.8 },
  neighbourhood: { limit: 1_600, weight: 1 },
};

/** The names this home could go by, most likely first. Empty when the town says it all. */
function partsOf(places: Place[]): Part[] {
  // Out in the country the odd subdivision has a name, but nobody would know it.
  if (places.filter(({ kind, metres }) => REACH[kind] && metres < 4_000).length < 3) return [];
  // Downtown is where a town's own name sits. In a big city it's just one more part of it.
  const middle = Math.min(...places.filter(({ kind, big }) => kind === 'town' || kind === 'village' || (kind === 'city' && !big)).map((place) => place.metres));
  return places
    .flatMap(({ name, kind, metres }) => {
      const reach = REACH[kind];
      if (!reach || metres > reach.limit || metres > middle) return [];
      // "Kitazawa 2" is a block number. The quarter around it has the name people use.
      const numbered = kind === 'neighbourhood' && /\d/.test(name) ? 600 : 0;
      return [{ name, away: Math.round(metres * reach.weight + numbered) }];
    })
    .sort((a, b) => a.away - b.away)
    .slice(0, 6);
}

/** Picks a name. A home between two parts of town goes by the one its listing mentions. */
export function pickPart(parts: Part[], words: string): string | null {
  const [nearest] = parts;
  if (!nearest) return null;
  const said = words.toLowerCase();
  // Only if it's nearly as close. Hosts like to say they're somewhere better known.
  const close = nearest.away * 1.5 + 150;
  return (parts.find(({ name, away }) => away <= close && said.includes(name.toLowerCase())) ?? nearest).name;
}

/** Enough names on a small map to know where you are. A town says more than a subdivision. */
function isPlaced(places: Place[], mpp: number): boolean {
  let told = 0;
  for (const { kind, x, y } of places) {
    if (Math.abs(x) < 200 * mpp && Math.abs(y) < 140 * mpp) told += PLACES[kind]! < 4 ? 1 : 0.5;
  }
  return told >= 2;
}

/* ---- what's nearby ---- */

function nearby(tiles: Tile[], home: Point, metres: number): Pick<Area, 'eat' | 'station'> {
  const eat = new Set<string>();
  let station: { name: string; away: number } | null = null;
  for (const { tile, feature, extent } of features(tiles, 'poi')) {
    const { class: kind, subclass } = feature.properties;
    const train = kind === 'railway' && TRAIN.has(String(subclass));
    if (!train && !EAT.has(String(kind))) continue;
    const point = feature.loadGeometry()[0]?.[0];
    if (!point) continue;
    const [x, y] = fromHome(tile, extent, home, metres)(point);
    const away = Math.hypot(x, y);
    const name = nameOf(feature);
    if (!train) {
      // Tiles overlap a little, so one cafe can turn up in two of them.
      if (away <= WALK) eat.add(`${name}@${Math.round(x / 20)},${Math.round(y / 20)}`);
    } else if (name && away <= TO_TRAIN && away < (station?.away ?? Infinity)) {
      station = { name: name.replace(/\s*\(.*\)$/, '').replace(/\s+(?:(?:railway|train|subway|metro)\s+)?station$/i, ''), away };
    }
  }
  return { eat: eat.size, station: station?.name ?? null };
}

/* ---- the drawing ---- */

type Scene = { base: Tile[]; streets: Tile[]; places: Place[]; home: Point; metres: number; scale: number };
type Test = (feature: VectorTileFeature) => boolean;

const is = (...kinds: string[]): Test => ({ properties }) => kinds.includes(String(properties.class));

function draw(scene: Scene): AreaMap {
  const { base, streets, home, metres, scale } = scene;
  const unit = metres / scale;

  const fill = (tiles: Tile[], layer: string, wanted: Test, slack = 0.5, smallest = 9) => {
    let path = '';
    for (const { tile, feature, extent } of features(tiles, layer)) {
      if (feature.type !== 3 || !wanted(feature)) continue;
      for (const ring of feature.loadGeometry()) {
        const shape = simplify(clip(ring.map(fromHome(tile, extent, home, unit))), slack);
        if (shape.length > 2 && size(shape) > smallest) path += `${trace(shape)}z`;
      }
    }
    return path;
  };
  const line = (tiles: Tile[], layer: string, wanted: Test, reach?: number) => {
    let path = '';
    for (const { tile, feature, extent } of features(tiles, layer)) {
      if (feature.type !== 2 || !wanted(feature)) continue;
      for (const ring of feature.loadGeometry()) {
        for (const run of inside(ring.map(fromHome(tile, extent, home, unit)), reach)) path += trace(simplify(run, 0.4));
      }
    }
    return path;
  };

  return {
    scale,
    green: fill(base, 'landcover', is('wood', 'grass'), 0.8, 24) + fill(base, 'park', () => true, 0.8, 24),
    sand: fill(base, 'landcover', is('sand')),
    water: fill(base, 'water', ({ properties }) => properties.class !== 'swimming_pool'),
    runway: line(base, 'aeroway', is('runway')),
    street: line(streets, 'transportation', is('tertiary', 'minor'), STREETS),
    road: line(base, 'transportation', is('primary', 'secondary')),
    highway: line(base, 'transportation', is('motorway', 'trunk')),
    labels: label(scene),
  };
}

/** The parts of a line that are on the drawing, or within `reach` of the pin. */
function inside(points: Point[], reach?: number): Point[][] {
  const off = ([x, y]: Point) => (reach ? Math.hypot(x, y) > reach : Math.abs(x) > HALF[0] || Math.abs(y) > HALF[1]);
  const runs: Point[][] = [];
  let run: Point[] = [];
  points.forEach((point, i) => {
    const last = points[i - 1];
    if (last && !(off(point) && off(last))) {
      if (!run.length) run.push(last);
      run.push(point);
    } else if (run.length) {
      runs.push(run);
      run = [];
    }
  });
  if (run.length) runs.push(run);
  return runs;
}

/** Cuts a shape down to the drawing, one edge at a time. */
function clip(points: Point[]): Point[] {
  let shape = points;
  for (const axis of [0, 1] as const) {
    for (const sign of [1, -1]) {
      const edge = HALF[axis] + 8;
      const next: Point[] = [];
      shape.forEach((point, i) => {
        const last = shape[(i || shape.length) - 1]!;
        const [a, b] = [last[axis] * sign, point[axis] * sign];
        if (a > edge !== b > edge) {
          const t = (edge - a) / (b - a);
          next.push([last[0] + (point[0] - last[0]) * t, last[1] + (point[1] - last[1]) * t]);
        }
        if (b <= edge) next.push(point);
      });
      shape = next;
    }
  }
  return shape;
}

/** Drops points that move the line by less than `slack` pixels (Douglas-Peucker). */
function simplify(points: Point[], slack: number): Point[] {
  if (points.length < 3) return points;
  const keep = new Uint8Array(points.length);
  keep[0] = keep[points.length - 1] = 1;
  const spans: [number, number][] = [[0, points.length - 1]];
  while (spans.length) {
    const [from, to] = spans.pop()!;
    const [[ax, ay], [bx, by]] = [points[from]!, points[to]!];
    const length = Math.hypot(bx - ax, by - ay);
    let [worst, at] = [slack, 0];
    for (let i = from + 1; i < to; i++) {
      const [x, y] = points[i]!;
      const off = length ? Math.abs((bx - ax) * (ay - y) - (ax - x) * (by - ay)) / length : Math.hypot(x - ax, y - ay);
      if (off > worst) [worst, at] = [off, i];
    }
    if (!at) continue;
    keep[at] = 1;
    spans.push([from, at], [at, to]);
  }
  return points.filter((_, i) => keep[i]);
}

function size(shape: Point[]): number {
  let twice = 0;
  shape.forEach(([x, y], i) => {
    const [px, py] = shape[(i || shape.length) - 1]!;
    twice += px * y - x * py;
  });
  return Math.abs(twice) / 2;
}

/** "M10 20l5 -3 2 8": where it starts, then steps, in quarter pixels. */
function trace(points: Point[]): string {
  let [x, y, path] = [0, 0, ''];
  points.forEach((point, i) => {
    const [nx, ny] = [Math.round(point[0] * FINE), Math.round(point[1] * FINE)];
    if (!i) path = `M${nx} ${ny}l`;
    else if (nx !== x || ny !== y) path += `${nx - x} ${ny - y} `;
    [x, y] = [nx, ny];
  });
  return path.endsWith('l') ? '' : path.trimEnd();
}

/** Everything that could have its name on the map, most useful first. The card picks the ones it has room for. */
function label({ base, places, home, metres, scale }: Scene): MapLabel[] {
  const unit = metres / scale;
  const wishes: (MapLabel & { order: number })[] = [];
  const wish = (name: string, [x, y]: Point, kind: MapLabel['kind'], order: number) => {
    if (name.length > 26 || Math.abs(x) > HALF[0] - 20 || Math.abs(y) > HALF[1] - 12) return;
    wishes.push({ text: name, x: Math.round(x), y: Math.round(y), kind, order });
  };

  for (const { name, kind, x, y, metres: away } of places) {
    const order = PLACES[kind]!;
    // Far from the pin, only names people know.
    if (order > 3 && away > 200 * scale) continue;
    wish(name, [x / scale, y / scale], order < 2 ? 'big' : 'small', order + away / (400 * scale));
  }
  const others: [layer: string, kind: MapLabel['kind'], order: number, wanted: Test][] = [
    ['water_name', 'water', 1.5, () => true],
    ['park', 'green', 2.5, (feature) => feature.type === 1 && Number(feature.properties.rank) <= 2],
    ['aerodrome_label', 'small', 1.8, is('international')],
  ];
  for (const [layer, kind, order, wanted] of others) {
    for (const { tile, feature, extent } of features(base, layer)) {
      const name = layer === 'aerodrome_label' ? text(feature.properties.iata) : nameOf(feature);
      const points = feature.loadGeometry()[0] ?? [];
      const middle = points[Math.floor(points.length / 2)];
      if (name && middle && wanted(feature)) wish(name, fromHome(tile, extent, home, unit)(middle), kind, order);
    }
  }

  const once = new Set<string>();
  return wishes
    .sort((a, b) => a.order - b.order)
    .filter(({ text: name }) => !once.has(name) && once.add(name))
    .slice(0, 48)
    .map(({ order: _, ...item }) => item);
}
