import type { MapLabel } from './types';

export type View = { width: number; height: number; zoom: number };
type Box = [left: number, top: number, right: number, bottom: number];

/** Roughly how wide each letter is, by kind. Close enough to keep names apart. */
const LETTER = { big: 6.9, small: 6.1, water: 6, green: 6.1 };
const EDGE = 6;

const touch = (a: Box, b: Box) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];

/**
 * The names there's room for, best first. The pin sits in the middle of the view, and nothing may
 * cover it, another home, or another name.
 */
export function pickLabels(labels: MapLabel[], { width, height, zoom }: View, homes: { x: number; y: number }[], keepClear: Box[] = []): MapLabel[] {
  const taken: Box[] = [
    [-20, -20, 20, 20],
    ...homes.map(({ x, y }): Box => [x * zoom - 14, y * zoom - 14, x * zoom + 14, y * zoom + 14]),
    ...keepClear,
  ];
  return labels.filter(({ text, x, y, kind }) => {
    const half = (text.length * LETTER[kind]) / 2 + 4;
    const box: Box = [x * zoom - half, y * zoom - 9, x * zoom + half, y * zoom + 9];
    if (box[0] < EDGE - width / 2 || box[2] > width / 2 - EDGE || box[1] < EDGE - height / 2 || box[3] > height / 2 - EDGE) return false;
    if (taken.some((other) => touch(box, other))) return false;
    taken.push(box);
    return true;
  });
}

/** How far one spot is from another on a map, in its pixels. */
export function offset(from: { lat: number; lng: number }, to: { lat: number; lng: number }, scale: number): { x: number; y: number } {
  const metres = 111_320;
  // The short way round, for trips that sit on the date line.
  const turn = ((to.lng - from.lng + 540) % 360) - 180;
  return {
    x: (turn * metres * Math.cos((from.lat * Math.PI) / 180)) / scale,
    y: ((from.lat - to.lat) * metres) / scale,
  };
}
