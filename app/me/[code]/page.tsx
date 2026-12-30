import type { Metadata } from 'next';
import { DeviceScreen } from '@/components/device-screen';
import { getDb } from '@/lib/db';
import { currentUser } from '@/lib/session';
import { countTrips, peekDeviceLink } from '@/lib/users';

export const metadata: Metadata = { title: 'Use this device', robots: { index: false }, referrer: 'no-referrer' };

export default async function Page({ params }: PageProps<'/me/[code]'>) {
  const { code } = await params;
  const db = await getDb();
  const owner = code.length <= 80 ? await peekDeviceLink(db, code) : null;
  const here = owner && (await currentUser());
  const trips = here && here.id !== owner.id ? await countTrips(db.query, here.id) : 0;
  return <DeviceScreen code={code} name={owner?.name ?? null} trips={trips} here={here?.name ?? ''} />;
}
