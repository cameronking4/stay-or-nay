import { Landing } from '@/components/landing';
import { getDb, hasDatabase } from '@/lib/db';
import { currentUser } from '@/lib/session';
import { getTrips } from '@/lib/trips';

export default async function Page() {
  if (!hasDatabase()) return <Landing trips={[]} ready={false} />;
  const user = await currentUser();
  return <Landing trips={user ? await getTrips(await getDb(), user.id) : []} ready />;
}

export const dynamic = 'force-dynamic';
