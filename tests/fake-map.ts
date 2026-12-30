/** A pretend map server. Say what's where in the world, and it answers with real vector tiles. */
import Pbf from 'pbf';

type Spot = [lat: number, lng: number];
export type Thing = { layer: string; class: string; name?: string; subclass?: string; rank?: number } & (
  | { at: Spot }
  | { line: Spot[] }
  | { shape: Spot[] }
);

const EXTENT = 4096;
/** Real tiles repeat a little of their neighbors, so ours do too. */
const EXTRA = 256;

const project = ([lat, lng]: Spot): [number, number] => [
  (lng + 180) / 360,
  (1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) / 2,
];

export const TILES = 'https://tiles.test/planet';

export function fakeMap(things: Thing[], { broken = false } = {}) {
  const asked: { url: string; agent: string }[] = [];
  let open = 0;
  let most = 0;
  const fetcher = async (url: string, init?: RequestInit): Promise<Response> => {
    asked.push({ url, agent: new Headers(init?.headers).get('user-agent') ?? '' });
    most = Math.max(most, ++open);
    await new Promise((resolve) => setTimeout(resolve, 1));
    open--;
    if (broken) return new Response('no', { status: 500 });
    if (url === TILES) return Response.json({ tiles: [`${TILES}/{z}/{x}/{y}.pbf`] });
    const [z, x, y] = url.match(/(\d+)\/(\d+)\/(\d+)\.pbf$/)!.slice(1).map(Number) as [number, number, number];
    const bytes = tile(things, z, x, y);
    return bytes.length ? new Response(bytes) : new Response(null, { status: 404 });
  };
  return { fetcher, asked, most: () => most };
}

function tile(things: Thing[], z: number, x: number, y: number): Uint8Array<ArrayBuffer> {
  const layers = new Map<string, { thing: Thing; type: number; points: [number, number][] }[]>();
  for (const thing of things) {
    const [type, spots] = 'at' in thing ? [1, [thing.at]] : 'line' in thing ? [2, thing.line] : [3, thing.shape];
    const points = spots.map((spot): [number, number] => {
      const [wx, wy] = project(spot);
      return [Math.round((wx * 2 ** z - x) * EXTENT), Math.round((wy * 2 ** z - y) * EXTENT)];
    });
    const near = (n: number) => n >= -EXTRA && n <= EXTENT + EXTRA;
    if (type === 1 && !points.every(([px, py]) => near(px) && near(py))) continue;
    layers.set(thing.layer, [...(layers.get(thing.layer) ?? []), { thing, type: type as number, points }]);
  }
  const pbf = new Pbf();
  for (const [name, found] of layers) {
    pbf.writeMessage(3, (_: unknown, layer?: Pbf) => {
      const out = layer!;
      const keys = ['class', 'subclass', 'name', 'rank'] as const;
      const values: (string | number)[] = [];
      out.writeVarintField(15, 2);
      out.writeStringField(1, name);
      found.forEach(({ thing, type, points }) => {
        const tags = keys.flatMap((key, k) => (thing[key] === undefined ? [] : [k, values.push(thing[key]) - 1]));
        out.writeMessage(2, (_f: unknown, feature?: Pbf) => {
          feature!.writePackedVarint(2, tags);
          feature!.writeVarintField(3, type);
          feature!.writePackedVarint(4, commands(points, type));
        }, null);
      });
      keys.forEach((key) => out.writeStringField(3, key));
      values.forEach((value) =>
        out.writeMessage(4, (_v: unknown, field?: Pbf) => {
          if (typeof value === 'string') field!.writeStringField(1, value);
          else field!.writeVarintField(4, value);
        }, null),
      );
      out.writeVarintField(5, EXTENT);
    }, null);
  }
  return new Uint8Array(pbf.finish());
}

function commands(points: [number, number][], type: number): number[] {
  const zigzag = (n: number) => (n << 1) ^ (n >> 31);
  let [cx, cy] = [0, 0];
  const step = ([x, y]: [number, number]) => {
    const pair = [zigzag(x - cx), zigzag(y - cy)];
    [cx, cy] = [x, y];
    return pair;
  };
  const [first, ...rest] = points;
  return [9, ...step(first!), ...(rest.length ? [2 | (rest.length << 3), ...rest.flatMap(step)] : []), ...(type === 3 ? [15] : [])];
}
