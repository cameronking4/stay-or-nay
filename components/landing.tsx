'use client';

import { ChevronRight, Share, Smartphone } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { call, problem } from '@/lib/api';
import { formatStay } from '@/lib/dates';
import { handOff } from '@/lib/local';
import { toast } from '@/lib/toast';
import type { TripSummary } from '@/lib/types';
import { useFreshOnReturn } from '@/lib/use-fresh-on-return';
import { cn, count } from '@/lib/utils';
import { AddBox } from './add-box';
import { Fan } from './hero';
import { Cover } from './home-bits';
import { Logo } from './logo';
import { ThemeToggle } from './theme';
import { Button, button } from './ui/button';
import { iconClass, Tip } from './ui/tip';

/** The front door. New people see what it is and one field; people with trips see their trips first. */
export function Landing({ trips, ready }: { trips: TripSummary[]; ready: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  useFreshOnReturn();

  const start = async (text: string) => {
    setBusy(true);
    try {
      const { id, links } = await call<{ id: string; links: string[] }>('POST', '/api/trips', { text });
      if (links.length) handOff(id, [{ text }]);
      router.push(`/t/${id}`);
    } catch (error) {
      toast(problem(error));
      setBusy(false);
    }
  };

  const box = (
    <>
      <AddBox onLinks={start} busy={busy} className={cn('w-full', !trips.length && 'max-w-[440px]')} />
      <div className={cn('mt-3 flex flex-wrap gap-x-1', trips.length ? '-ml-4' : 'justify-center')}>
        <Button variant="text" size="md" onClick={() => start('')} disabled={busy}>
          Start with an empty trip
        </Button>
        <Link href="/demo" className={button({ variant: 'text', size: 'md' })}>
          Try the demo
        </Link>
      </div>
    </>
  );

  return (
    <div className="mx-auto flex min-h-dvh max-w-[680px] flex-col px-4 pt-[env(safe-area-inset-top)]">
      <header className="-mr-2 flex h-[52px] shrink-0 items-center">
        <span className="flex flex-1 items-center gap-2 text-base font-semibold tracking-[-0.015em]">
          <Logo /> Stay or Nay
        </span>
        <Tip label="Share straight from Airbnb">
          <Link href="/setup" className={iconClass} aria-label="Share straight from Airbnb">
            <Share size={18} />
          </Link>
        </Tip>
        <ThemeToggle />
      </header>

      {trips.length ? (
        <main className="flex-1 pt-3 pb-8">
          <h1 className="text-[30px] tracking-[-0.035em]">Your trips</h1>
          <ul className="mt-3 divide-y">
            {trips.map((trip) => (
              <li key={trip.id}>
                <TripRow trip={trip} />
              </li>
            ))}
          </ul>
          <h2 className="mt-9 mb-3 text-[17px]">Start another</h2>
          {box}
        </main>
      ) : (
        <main className="flex flex-1 flex-col items-center justify-center py-6 text-center">
          <Fan photos={['/demo/aframe-1.webp', '/demo/lake-1.webp', '/demo/coast-1.webp']} />
          <h1 className="mt-9 text-[clamp(38px,11vw,54px)] tracking-[-0.04em]">Stay or Nay</h1>
          <p className="mt-3 mb-6 max-w-[36ch] text-base text-pretty text-muted-foreground">
            Drop in homes from Airbnb, send one link to your group, and swipe until you all agree on one.
          </p>
          {ready ? (
            box
          ) : (
            <div className="max-w-[440px] rounded-2xl border p-4 text-left">
              <p className="font-semibold">Almost there. This site needs a database.</p>
              <p className="mt-1 text-muted-foreground">
                On Vercel, open the project's Storage tab, add a Postgres database, and redeploy. The demo works without one.
              </p>
              <Link href="/demo" className={cn(button({ variant: 'primary', size: 'md' }), 'mt-3')}>
                Try the demo
              </Link>
            </div>
          )}
        </main>
      )}

      <footer className="shrink-0 pt-2 pb-[calc(18px+env(safe-area-inset-bottom))] text-center text-[13px] text-muted-foreground">
        <Link href="/setup" className="inline-flex items-center gap-1.5 font-medium text-foreground">
          <Smartphone size={15} /> Share homes here straight from Airbnb
        </Link>
        <p className="mt-2">Free, no account. Not affiliated with Airbnb.</p>
      </footer>
    </div>
  );
}

function TripRow({ trip }: { trip: TripSummary }) {
  const status = trip.winner
    ? `Staying at ${trip.winner}`
    : trip.left
      ? `${count(trip.left, 'home')} to swipe`
      : trip.homes
        ? 'All swiped'
        : 'No homes yet';
  return (
    <Link href={`/t/${trip.id}`} className="group flex items-center gap-3.5 py-3">
      <Cover url={trip.photo} width={240} className="h-16 w-[84px] shrink-0 rounded-[13px]" />
      <span className="min-w-0 flex-1">
        <b className="block truncate text-base font-semibold tracking-[-0.01em]">{trip.title}</b>
        <span className="mt-0.5 block truncate text-sm text-muted-foreground">
          {[formatStay(trip.checkIn, trip.checkOut), trip.members > 1 && `${trip.members} people`].filter(Boolean).join(' · ')}
        </span>
        <span className={cn('block truncate text-sm', trip.left && !trip.winner ? 'font-medium text-brand-ink' : 'text-muted-foreground')}>{status}</span>
      </span>
      <ChevronRight size={18} className="shrink-0 text-faint transition-transform group-hover:translate-x-0.5" />
    </Link>
  );
}
