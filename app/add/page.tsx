import type { Metadata } from 'next';
import { AddScreen } from '@/components/add-screen';
import { getDb } from '@/lib/db';
import { currentUser } from '@/lib/session';
import { getTrips } from '@/lib/trips';

export const metadata: Metadata = { title: 'Add a home', robots: { index: false } };
export const dynamic = 'force-dynamic';

/** Android's share sheet, the iPhone shortcut and the bookmarklet all end up here. */
export default async function Page() {
  const user = await currentUser();
  const trips = user ? await getTrips(await getDb(), user.id) : [];
  return <AddScreen trips={trips.filter((trip) => !trip.winner)} />;
}
