import { Landing } from '@/components/landing';
import { getDb, hasDatabase } from '@/lib/db';
import { faqJsonLd } from '@/lib/seo';
import { currentUser } from '@/lib/session';
import { getTrips } from '@/lib/trips';
import { LANDING_FAQS } from '@/lib/use-cases';

export default async function Page() {
  const ready = hasDatabase();
  const user = ready ? await currentUser() : null;
  const trips = user ? await getTrips(await getDb(), user.id) : [];
  return (
    <>
      {!trips.length && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd(LANDING_FAQS)) }} />}
      <Landing trips={trips} ready={ready} />
    </>
  );
}

export const dynamic = 'force-dynamic';

