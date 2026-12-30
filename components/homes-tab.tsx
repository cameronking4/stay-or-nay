'use client';

import { ArrowUpRight, Pencil, RotateCcw, UserPlus, X } from 'lucide-react';
import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { formatStay } from '@/lib/dates';
import { LIMITS } from '@/lib/limits';
import { place } from '@/lib/place';
import { STAR, STAY, type Home } from '@/lib/types';
import type { Import, Imports } from '@/lib/use-imports';
import type { TripApi } from '@/lib/use-trip';
import { cn, count } from '@/lib/utils';
import { AddBox } from './add-box';
import { Cover, sizes, stars } from './home-bits';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { iconClass, IconButton } from './ui/tip';
import { HeartIcon, NayIcon, StarIcon } from './vote-icons';

type Props = {
  api: TripApi;
  imports: Imports;
  onOpen: (home: Home) => void;
  onEdit: () => void;
  onInvite: () => void;
  onSwipe: () => void;
};

export function HomesTab({ api, imports, onOpen, onEdit, onInvite, onSwipe }: Props) {
  const { trip } = api;
  const left = trip.homes.filter((home) => home.myVote === 0).length;
  const alone = trip.members.length < 2;
  const empty = !trip.homes.length && !imports.items.length;
  const details = [formatStay(trip.checkIn, trip.checkOut), trip.guests && count(trip.guests, 'guest'), trip.homes.length && count(trip.homes.length, 'home')]
    .filter(Boolean)
    .join(' · ');

  return (
    <>
      <section className="scroller" aria-label="Homes">
        <div className="mx-auto max-w-[980px] px-4 pt-3 pb-8">
          <div className="flex items-start gap-1">
            <div className="min-w-0 flex-1">
              <h1 className="text-[30px] tracking-[-0.035em] text-balance wrap-anywhere">{trip.title}</h1>
              {details && <p className="mt-1.5 text-muted-foreground">{details}</p>}
            </div>
            {trip.ownerId === trip.me && !api.demo && (
              <IconButton label="Name and dates" onClick={onEdit}>
                <Pencil size={18} />
              </IconButton>
            )}
          </div>

          {!api.demo && (
            <AddBox
              className="mt-4"
              placeholder={empty ? 'Paste an Airbnb link' : 'Paste another link'}
              onLinks={(text) => imports.start([{ text }])}
            />
          )}

          {empty && <HowToAdd />}

          <ul className="mt-5 grid grid-cols-2 gap-x-3 gap-y-5 min-[700px]:grid-cols-3 min-[960px]:grid-cols-4">
            {imports.items.map((item) => (
              <li key={item.key} className={item.status === 'loading' ? '' : 'col-span-full'}>
                {item.status === 'loading' ? <Loading /> : <NeedsHand item={item} imports={imports} />}
              </li>
            ))}
            {[...trip.homes].reverse().map((home) => (
              <li key={home.id}>
                <Tile home={home} finder={alone ? '' : home.addedBy === trip.me ? 'Your find' : `${home.addedByName || 'Someone'}'s find`} onOpen={onOpen} />
              </li>
            ))}
          </ul>
        </div>
      </section>

      {trip.homes.length > 0 && (left > 0 || alone) && (
        <footer className="dock">
          <div className="mx-auto flex max-w-[620px] gap-2">
            {alone && !api.demo && (
              <Button variant={left ? 'secondary' : 'primary'} className="flex-1" onClick={onInvite}>
                <UserPlus size={18} /> Invite
              </Button>
            )}
            {left > 0 && (
              <Button variant="primary" className="flex-[1.6]" onClick={onSwipe}>
                Swipe {count(left, 'home')}
              </Button>
            )}
          </div>
        </footer>
      )}
    </>
  );
}

function Tile({ home, finder, onOpen }: { home: Home; finder: string; onOpen: (home: Home) => void }) {
  return (
    <button type="button" className="group block w-full text-left" onClick={() => onOpen(home)}>
      <span className="relative block aspect-4/3 overflow-hidden rounded-2xl bg-muted">
        <Cover url={home.photos[0]} width={480} className="size-full transition-transform duration-500 ease-soft group-hover:scale-[1.03]" />
        {home.myVote !== 0 && (
          <span
            className={cn(
              'absolute top-2 right-2 grid size-7 place-items-center rounded-full',
              home.myVote === STAY || home.myVote === STAR ? 'bg-brand text-brand-foreground' : 'bg-black/64 text-white',
            )}
          >
            {home.myVote === STAR ? <StarIcon size={15} /> : home.myVote === STAY ? <HeartIcon size={15} /> : <NayIcon size={14} />}
            <span className="sr-only">{home.myVote === STAR ? 'Your top pick' : home.myVote === STAY ? 'You said stay' : 'You said nay'}</span>
          </span>
        )}
      </span>
      <span className="mt-2 line-clamp-2 leading-tight font-semibold tracking-[-0.01em]">{home.title}</span>
      {place(home) && <span className="mt-0.5 line-clamp-1 text-sm">{place(home)}</span>}
      <span className="mt-0.5 line-clamp-2 text-[13px] text-muted-foreground">
        {[home.rating && `★ ${stars(home.rating)}`, sizes(home)].filter(Boolean).join(' · ')}
      </span>
      {finder && <span className="mt-0.5 block truncate text-[13px] text-muted-foreground">{finder}</span>}
    </button>
  );
}

function Loading() {
  return (
    <div role="status" aria-label="Reading the listing">
      <div className="shimmer aspect-4/3 rounded-2xl" />
      <div className="shimmer mt-2.5 h-4 w-4/5 rounded-md" />
      <div className="shimmer mt-2 h-3 w-3/5 rounded-md" />
    </div>
  );
}

/** A link that didn't work out: ask for a name, or offer another go. */
function NeedsHand({ item, imports }: { item: Import; imports: Imports }) {
  const [title, setTitle] = useState(item.guess);
  const [area, setArea] = useState('');
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (title.trim()) imports.retry(item, { title: title.trim(), area: area.trim() || undefined });
  };
  return (
    <div className="rounded-2xl border bg-card p-3.5">
      <div className="flex items-start gap-1">
        <p className="flex-1 pt-0.5 text-[15px] text-pretty">{item.message}</p>
        <a className={cn(iconClass, '-my-1.5')} href={item.url} target="_blank" rel="noopener noreferrer" aria-label="Open the link">
          <ArrowUpRight size={18} />
        </a>
        <IconButton label="Dismiss" className="-my-1.5" onClick={() => imports.dismiss(item.key)}>
          <X size={18} />
        </IconButton>
      </div>
      {item.status === 'needs_name' ? (
        <form className="mt-3 flex flex-wrap gap-2" onSubmit={submit}>
          <Input
            className="h-11 min-w-48 flex-[2]"
            value={title}
            maxLength={LIMITS.title}
            placeholder="Cabin with the big deck"
            aria-label="Name for this home"
            onChange={(event) => setTitle(event.target.value)}
          />
          <Input
            className="h-11 min-w-36 flex-1"
            value={area}
            maxLength={LIMITS.area}
            placeholder="Part of town"
            aria-label="Part of town, if you know it"
            onChange={(event) => setArea(event.target.value)}
          />
          <Button type="submit" variant="primary" size="md" disabled={!title.trim()}>
            Add
          </Button>
        </form>
      ) : (
        item.again && (
          <Button size="sm" className="mt-3" onClick={() => imports.retry(item)}>
            <RotateCcw size={15} /> Try again
          </Button>
        )
      )}
    </div>
  );
}

function HowToAdd() {
  return (
    <div className="mt-10 text-center">
      <ol className="mx-auto grid max-w-[34ch] gap-1 text-muted-foreground">
        <li>Open a home on Airbnb and tap share.</li>
        <li>Copy the link and paste it here.</li>
        <li>Do that a few times, then invite your group.</li>
      </ol>
      <Link href="/setup" className="mt-4 inline-block font-medium underline decoration-border underline-offset-4 hover:decoration-foreground">
        Skip the copying next time
      </Link>
    </div>
  );
}
