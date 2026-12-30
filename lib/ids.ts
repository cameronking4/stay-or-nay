import { createHash, randomBytes, randomInt } from 'node:crypto';

// No 0/o, 1/l/i, so an id survives being read out loud.
const ALPHABET = '23456789abcdefghjkmnpqrstuvwxyz';

export function newId(length = 12): string {
  let id = '';
  for (let i = 0; i < length; i++) id += ALPHABET[randomInt(ALPHABET.length)];
  return id;
}

/** Knowing a trip's id is what lets you open it, so ids have to be unguessable (about 59 bits). */
export const newTripId = () => newId(12);
export const isId = (value: string) => /^[2-9a-hjkmnp-z]{8,20}$/.test(value);

export const newToken = () => randomBytes(32).toString('base64url');
export const hash = (value: string) => createHash('sha256').update(value).digest('hex');
