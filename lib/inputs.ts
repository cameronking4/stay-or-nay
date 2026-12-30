/** What the API accepts. */
import { z } from 'zod';
import { tidy } from './airbnb';
import { isDay } from './dates';
import { LIMITS } from './limits';

/** Trimmed, single-line, capped. An empty string comes out as null. */
const line = (max: number) =>
  z
    .string()
    .max(2_000)
    .transform((value) => tidy(value, max));

const day = z.string().refine(isDay, 'Pick a real date.');

export const stay = z
  .object({
    checkIn: day.nullable(),
    checkOut: day.nullable(),
    guests: z.number().int().min(1).max(LIMITS.guests).nullable(),
  })
  .refine((value) => (value.checkIn === null) === (value.checkOut === null), 'Add both dates, or neither.')
  .refine((value) => !value.checkIn || !value.checkOut || value.checkIn < value.checkOut, 'Check-out has to be after check-in.');

export const tripDetails = z.intersection(z.object({ name: line(LIMITS.tripName).nullable() }), stay);

export const newTrip = z.object({
  /** Links about to be added. Only read for their dates and group size. */
  text: z.string().max(40_000).default(''),
});

export const person = z.object({
  name: line(LIMITS.userName).refine((name) => name !== null, 'Type a name first.'),
});

const pageText = z.string().max(4_000).nullish();

export const importInput = z.object({
  text: z.string().min(1).max(4_000),
  page: z
    .object({
      ogUrl: pageText,
      ogTitle: pageText,
      ogDescription: pageText,
      ogImage: pageText,
      jsonLd: z.array(z.string().max(60_000)).max(6).optional(),
    })
    .optional(),
  manual: z.object({ title: z.string().min(1).max(500), area: z.string().max(500).optional() }).optional(),
});

export const newHome = importInput.extend({ note: line(LIMITS.note).nullish() });
export const homeNote = z.object({ note: line(LIMITS.note).nullable() });

const id = z.string().min(8).max(20);
export const vote = z.object({
  homeId: id,
  value: z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3)]),
});
export const winner = z.object({ homeId: id.nullable() });
export const deviceCode = z.object({
  code: z.string().min(20).max(80),
  /** They were told this browser has trips of its own, and said to bring them along. */
  merge: z.boolean().default(false),
});
