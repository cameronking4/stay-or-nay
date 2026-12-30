/** How to say where a home is. */
import type { Facts, Where } from './types';

/** Where a home is, the part you'd say first in `name`. Pass what the map found if the home doesn't have it yet. */
export function placeOf(home: Pick<Facts, 'neighborhood' | 'area'>, found?: Where | null): { name: string | null; town: string | null } {
  const part = home.neighborhood ?? found?.neighborhood ?? null;
  const same = part?.toLowerCase() === home.area?.toLowerCase();
  return { name: part ?? home.area, town: part && !same ? home.area : null };
}

/** "Silver Lake, Los Angeles" */
export const place = (home: Pick<Facts, 'neighborhood' | 'area'>) => Object.values(placeOf(home)).filter(Boolean).join(', ');

/** "Cabin in Silver Lake, Los Angeles", or whichever half we know. */
export const where = (home: Facts) => [home.kind, place(home)].filter(Boolean).join(home.kind && place(home) ? ' in ' : '');

/** "25+ places to eat nearby". Rounded down, because not every cafe is on the map. */
export function eatLine(eat: number | null | undefined, nearby = 'nearby'): string | null {
  if (eat == null) return null;
  if (eat < 3) return 'Few places to eat nearby';
  const step = eat < 20 ? 1 : eat < 100 ? 5 : 100;
  return `${step === 1 ? eat : `${Math.min(100, Math.floor(eat / step) * step)}+`} places to eat ${nearby}`;
}
