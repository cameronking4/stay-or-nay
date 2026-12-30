'use client';

import Link from 'next/link';
import { useState } from 'react';
import { call, problem } from '@/lib/api';
import { toast } from '@/lib/toast';
import { cn, count } from '@/lib/utils';
import { Logo } from './logo';
import { Button, button } from './ui/button';

type Props = {
  code: string;
  /** Whose link this is, or null when it has been used or ran out. */
  name: string | null;
  /** Trips this browser already has as somebody else. */
  trips: number;
  here: string;
};

/** Opens on your other phone or laptop. It waits for a tap, so a link preview can't use up the code. */
export function DeviceScreen({ code, name, trips, here }: Props) {
  const [busy, setBusy] = useState(false);
  const use = async (merge: boolean) => {
    setBusy(true);
    try {
      await call('PUT', '/api/me/device', { code, merge });
      window.location.assign('/');
    } catch (error) {
      toast(problem(error));
      setBusy(false);
    }
  };
  const who = name ? `"${name}"` : 'someone without a name yet';

  return (
    <main className="shell items-center justify-center px-6 text-center">
      <Logo size={34} />
      {name === null ? (
        <Words title="That link has run out">
          It works once, for 15 minutes. On your first device, open a trip, tap your group, then Use another device.
        </Words>
      ) : trips ? (
        // The link could come from someone fishing for trips, so say what happens before it does.
        <Words title="Are these both you?">
          This browser already has {count(trips, 'trip')}
          {here && ` as "${here}"`}. The link belongs to {who}. If that's also you, you can bring them together. If somebody sent
          you this link, leave it. They would get your trips.
        </Words>
      ) : (
        <Words title="Use this device too?">
          It signs this browser in as {who}. Only do this with a link you made yourself.
        </Words>
      )}
      <div className="mt-6 grid w-full max-w-80 gap-2.5">
        {name !== null && !trips && (
          <Button variant="primary" disabled={busy} onClick={() => use(false)}>
            Yes, that's me
          </Button>
        )}
        <Link href="/" className={cn(button({ variant: trips || name === null ? 'primary' : 'text' }))}>
          {trips ? 'Leave things as they are' : name === null ? 'Go to Stay or Nay' : 'Not now'}
        </Link>
        {trips > 0 && (
          <Button disabled={busy} onClick={() => use(true)}>
            Both are me, bring them together
          </Button>
        )}
      </div>
    </main>
  );
}

function Words({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <>
      <h1 className="mt-5 text-[30px] tracking-[-0.035em] text-balance">{title}</h1>
      <p className="mt-2.5 max-w-[38ch] text-pretty text-muted-foreground">{children}</p>
    </>
  );
}
