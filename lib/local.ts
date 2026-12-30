/** Small things this browser remembers. Private windows can refuse storage, so every call may quietly do nothing. */
import type { PageParts } from './airbnb';

export function load<T>(key: string, fallback: T): T {
  try {
    const value = localStorage.getItem(key);
    return value === null ? fallback : (JSON.parse(value) as T);
  } catch {
    return fallback;
  }
}

export function save(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Nothing we can do, and nothing breaks without it.
  }
}

/** A link on its way into a trip, with whatever the bookmarklet read from the page. */
export type Incoming = { text: string; page?: PageParts };

const slot = (tripId: string) => `stay-or-nay:incoming:${tripId}`;

/** Leaves links for the trip page to pick up, so we can move there before they are imported. */
export function handOff(tripId: string, items: Incoming[]): void {
  try {
    sessionStorage.setItem(slot(tripId), JSON.stringify(items));
  } catch {
    // The trip still opens. They can paste the link again.
  }
}

export function pickUp(tripId: string): Incoming[] {
  try {
    const value = sessionStorage.getItem(slot(tripId));
    sessionStorage.removeItem(slot(tripId));
    return value ? (JSON.parse(value) as Incoming[]) : [];
  } catch {
    return [];
  }
}
