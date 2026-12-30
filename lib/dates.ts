const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** True for a real calendar day written as YYYY-MM-DD. */
export function isDay(value: unknown): value is string {
  if (typeof value !== 'string' || !/^20\d\d-\d\d-\d\d$/.test(value)) return false;
  const day = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(day.getTime()) && day.toISOString().slice(0, 10) === value;
}

/** Keeps a pair of dates only when both are real and in order. */
export function stayDates(checkIn: unknown, checkOut: unknown): { checkIn: string | null; checkOut: string | null } {
  if (isDay(checkIn) && isDay(checkOut) && checkIn < checkOut) return { checkIn, checkOut };
  return { checkIn: null, checkOut: null };
}

const parts = (day: string) => {
  const [y, m, d] = day.split('-').map(Number) as [number, number, number];
  return { y, m, d, month: MONTHS[m - 1] };
};

/** "Mar 5 to 8", "Jan 30 to Feb 2", "Dec 30, 2026 to Jan 2, 2027". */
export function formatStay(checkIn: string | null, checkOut: string | null): string {
  if (!checkIn || !checkOut) return '';
  const a = parts(checkIn);
  const b = parts(checkOut);
  if (a.y !== b.y) return `${a.month} ${a.d}, ${a.y} to ${b.month} ${b.d}, ${b.y}`;
  if (a.m !== b.m) return `${a.month} ${a.d} to ${b.month} ${b.d}`;
  return `${a.month} ${a.d} to ${b.d}`;
}
