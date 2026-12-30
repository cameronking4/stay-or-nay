/**
 * Draws the maps for the demo and saves them next to its photos, so /demo needs no database and
 * never asks anyone for a map. Run it after moving a demo home or changing how maps are drawn:
 *
 *   node scripts/demo-areas.mjs
 */
import { writeFile } from 'node:fs/promises';
import { drawArea, pickPart } from '../lib/area.ts';
import { HOMES } from '../lib/demo-homes.ts';

for (const [i, { title, lat, lng }] of HOMES.entries()) {
  const { parts, ...area } = await drawArea(lat, lng);
  const neighborhood = pickPart(parts, title);
  const file = `public/demo/demo-${i + 1}.json`;
  await writeFile(file, JSON.stringify({ neighborhood, ...area }));
  // These also live in lib/demo-homes.ts, so the words are there before the map is.
  console.log(`${file}: neighborhood ${JSON.stringify(neighborhood)}, eat ${area.eat}, station ${JSON.stringify(area.station)}`);
}
