'use client';

import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { call, problem } from '@/lib/api';
import { formatStay } from '@/lib/dates';
import { LIMITS } from '@/lib/limits';
import { save } from '@/lib/local';
import { names } from '@/lib/rank';
import { toast } from '@/lib/toast';
import type { Invite } from '@/lib/types';
import { count } from '@/lib/utils';
import { TAUGHT } from './deck';
import { Fan, HowToSwipe } from './hero';
import { Logo } from './logo';
import { Button } from './ui/button';
import { Input } from './ui/input';

/** What the link opens for someone who isn't in the trip yet. A name is all it asks for. */
export function JoinScreen({ invite, name }: { invite: Invite; name: string }) {
  const [value, setValue] = useState(name);
  const [busy, setBusy] = useState(false);
  const router = useRouter();

  const join = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    save(TAUGHT, true);
    try {
      await call('POST', `/api/trips/${invite.id}/members`, { name: value.trim() });
      // The page renders the trip instead of this screen now that you're in it.
      router.refresh();
    } catch (error) {
      toast(problem(error));
      setBusy(false);
    }
  };

  const from = invite.from || 'Your friend';
  const place = invite.title === 'New trip' ? '' : invite.title;
  // Non-breaking spaces, so "Mar 5 to 8" stays on one line.
  const dates = formatStay(invite.checkIn, invite.checkOut).replace(/ /g, '\u00a0');
  const already = invite.members.filter((member) => member !== invite.from);
  const text = invite.homes
    ? `${from} has ${count(invite.homes, 'home')} lined up${place ? ` for ${place}` : ''}${dates ? `, ${dates}` : ''}. Swipe on your own, then see where you all agree.`
    : `${from} is putting together homes${place ? ` for ${place}` : ''}${dates ? `, ${dates}` : ''}. Join in and add your own.`;

  return (
    <div className="shell">
      <header className="flex h-[52px] shrink-0 items-center gap-2 px-4 font-semibold tracking-[-0.015em]">
        <Logo /> Stay or Nay
      </header>
      <main className="scroller flex flex-col items-center justify-center-safe px-6 pt-2 pb-[calc(18px+env(safe-area-inset-bottom))] text-center *:shrink-0">
        {invite.photos.length > 0 && <Fan photos={invite.photos} />}
        <h1 className="mt-7 text-[clamp(28px,8vw,44px)] tracking-[-0.035em] text-balance">Where should we stay?</h1>
        <p className="mt-3 max-w-[36ch] text-base text-pretty text-muted-foreground">{text}</p>
        <div className="mt-5">
          <HowToSwipe />
        </div>
        <form onSubmit={join} className="mt-6 grid w-full max-w-[340px] gap-2.5">
          <Input
            value={value}
            maxLength={LIMITS.userName}
            placeholder="Your name"
            aria-label="Your name"
            autoComplete="given-name"
            enterKeyHint="go"
            onChange={(event) => setValue(event.target.value)}
          />
          <Button type="submit" variant="primary" disabled={busy || !value.trim()}>
            {invite.homes ? 'Start swiping' : 'Join the trip'}
          </Button>
        </form>
        {already.length > 0 && <p className="mt-3.5 text-sm text-muted-foreground">{names(already.map((member) => ({ name: member })))} already joined</p>}
      </main>
    </div>
  );
}
