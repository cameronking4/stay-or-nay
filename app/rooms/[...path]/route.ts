import { redirect } from 'next/navigation';

/**
 * Swap airbnb.com for this site in the address bar and the home comes along:
 * /rooms/12345678?check_in=... goes to the add screen with the original link.
 */
export async function GET(request: Request) {
  const { pathname, search } = new URL(request.url);
  redirect(`/add?url=${encodeURIComponent(`https://www.airbnb.com${pathname}${search}`)}`);
}
