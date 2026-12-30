import { describe, expect, it } from 'vitest';
import { eatLine, place, placeOf, where } from '@/lib/place';
import { listing } from './helpers';

const home = listing('1', { kind: 'Loft', area: 'Big City', neighborhood: 'Harbor' });

describe('saying where a home is', () => {
  it('leads with the part of town', () => {
    expect(placeOf(home)).toEqual({ name: 'Harbor', town: 'Big City' });
    expect(place(home)).toBe('Harbor, Big City');
    expect(where(home)).toBe('Loft in Harbor, Big City');
  });

  it('uses what the map found until the home knows it itself', () => {
    expect(placeOf({ ...home, neighborhood: null }, { neighborhood: 'Mill Row', eat: 3, station: null })).toEqual({ name: 'Mill Row', town: 'Big City' });
  });

  it("doesn't say the same name twice, or make one up", () => {
    expect(placeOf({ ...home, area: 'harbor' })).toEqual({ name: 'Harbor', town: null });
    expect(where({ ...home, neighborhood: null })).toBe('Loft in Big City');
    expect(placeOf({ ...home, neighborhood: null, area: null })).toEqual({ name: null, town: null });
    expect(where({ ...home, neighborhood: null, area: null })).toBe('Loft');
  });

  it('counts places to eat without pretending to be exact', () => {
    expect([null, 0, 2, 3, 19, 27, 99, 605].map((eat) => eatLine(eat))).toEqual([
      null,
      'Few places to eat nearby',
      'Few places to eat nearby',
      '3 places to eat nearby',
      '19 places to eat nearby',
      '25+ places to eat nearby',
      '95+ places to eat nearby',
      '100+ places to eat nearby',
    ]);
    expect(eatLine(33, 'within a ten minute walk')).toBe('30+ places to eat within a ten minute walk');
  });
});
