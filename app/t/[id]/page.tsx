import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import { JoinScreen } from '@/components/join-screen';
import { TripApp } from '@/components/trip-app';
import { formatStay } from '@/lib/dates';
import { getDb } from '@/lib/db';
import { AppError } from '@/lib/errors';
import { isId } from '@/lib/ids';
import { currentUser } from '@/lib/session';
import { getInvite, getTrip } from '@/lib/trips';
import { count } from '@/lib/utils';

type Props = PageProps<'/t/[id]'>;

const invite = cache(async (id: string) => (isId(id) ? getInvite((await getDb()).query, id) : null));

/** What the group chat shows when someone pastes the link. */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const trip = await invite((await params).id);
  if (!trip) return { title: 'Trip not found', robots: { index: false } };
  const title = trip.title === 'New trip' ? 'Pick a place to stay' : trip.title;
  const dates = formatStay(trip.checkIn, trip.checkOut);
  const group = trip.members.length > 1 ? ` ${trip.members.length} people are in.` : '';
  const description = `${trip.from || 'A friend'} wants your vote${trip.homes ? ` on ${count(trip.homes, 'home')}` : ''}${dates ? ` for ${dates}` : ''}.${group} Swipe blind, no account needed.`;
  return { title, description, openGraph: { title, description, siteName: 'Stay or Nay' }, robots: { index: false, follow: false } };
}

export default async function Page({ params }: Props) {
  const { id } = await params;
  const trip = await invite(id);
  if (!trip) notFound();
  const user = await currentUser();
  if (user) {
    try {
      const mine = await getTrip((await getDb()).query, id, user.id);
      return <TripApp key={id} initial={mine} />;
    } catch (error) {
      if (!(error instanceof AppError && error.code === 'not_member')) throw error;
    }
  }
  return <JoinScreen key={id} invite={trip} name={user?.name ?? ''} />;
}
