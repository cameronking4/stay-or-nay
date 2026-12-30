/** Keeps drawn areas in the database, and says what one looks like from a home. */
import { drawArea, hasMaps, pickPart, spotOf } from './area';
import type { Db } from './db';
import type { Area, Facts, HomeArea, Where } from './types';

export const NOWHERE: Where = { neighborhood: null, eat: null, station: null };

type Options = NonNullable<Parameters<typeof drawArea>[2]>;

/** Null when we don't know where the home is. Throws when the map doesn't answer. */
export async function areaOf(db: Db, facts: Facts, options?: Options): Promise<HomeArea | null> {
  const { lat, lng, title, blurb } = facts;
  if (lat === null || lng === null || !hasMaps()) return null;
  const { parts, ...rest } = await areaAt(db, lat, lng, options);
  return { neighborhood: pickPart(parts, `${title} ${blurb ?? ''}`), ...rest };
}

/** Adds what the map knows. A slow or missing map never holds up a home; the card asks again later. */
export async function located(db: Db, facts: Facts, options: Options = { seconds: 5 }): Promise<Facts> {
  if (typeof facts.eat === 'number') return facts;
  try {
    const area = await areaOf(db, facts, options);
    return area ? { ...facts, neighborhood: area.neighborhood, eat: area.eat, station: area.station } : facts;
  } catch (error) {
    console.warn('no map this time:', error instanceof Error ? error.message : error);
    return facts;
  }
}

async function areaAt(db: Db, lat: number, lng: number, options?: Options): Promise<Area> {
  const spot = spotOf(lat, lng);
  const [known] = await db.query<{ area: Area }>('select area from areas where spot = $1', [spot]);
  if (known) return known.area;
  const area = await drawArea(lat, lng, options);
  await db.query('insert into areas (spot, area) values ($1, $2) on conflict (spot) do nothing', [spot, JSON.stringify(area)]);
  return area;
}
