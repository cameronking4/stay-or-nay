'use client';

import { ArrowUpRight, Footprints, KeyRound, MapPin, Pencil, Trash2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { bookingUrl } from '@/lib/airbnb';
import { problem } from '@/lib/api';
import { LIMITS } from '@/lib/limits';
import { eatLine, placeOf } from '@/lib/place';
import { isYes } from '@/lib/rank';
import { toast } from '@/lib/toast';
import { NAY, STAR, STAY, type Home, type Trip, type VoteValue } from '@/lib/types';
import { useArea } from '@/lib/use-area';
import type { TripApi } from '@/lib/use-trip';
import { cn, photo } from '@/lib/utils';
import { AreaMap } from './area-map';
import { Embed, stars, Stats } from './home-bits';
import { Button, button } from './ui/button';
import { Input } from './ui/input';
import { Sheet } from './ui/sheet';
import { iconClass, IconButton, Tip } from './ui/tip';
import { HeartIcon, NayIcon, StarIcon } from './vote-icons';

type Props = {
  home: Home;
  api: TripApi;
  onClose: () => void;
  /** Votes on a home that's still in the deck go through the deck, so the card flies off. */
  onVote: (home: Home, value: VoteValue) => void;
};

export function HomeSheet({ home, api, onClose, onVote }: Props) {
  const { trip } = api;
  const mine = home.addedBy === trip.me;
  const owner = trip.ownerId === trip.me;
  const [editing, setEditing] = useState(false);
  const [sure, setSure] = useState(false);
  const link = bookingUrl(home.listingId, trip);

  const remove = async () => {
    if (!sure) return setSure(true);
    onClose();
    try {
      await api.removeHome(home.id);
      toast(`Took ${home.title} off the list`);
    } catch (error) {
      toast(problem(error));
    }
  };

  const lockIn = async () => {
    onClose();
    try {
      await api.setWinner(home.id);
    } catch (error) {
      toast(problem(error));
    }
  };

  return (
    <Sheet
      title={home.title}
      onClose={onClose}
      actions={
        !api.demo && (
          <Tip label="Open on Airbnb">
            <a className={iconClass} href={link} target="_blank" rel="noopener noreferrer" aria-label="Open on Airbnb">
              <ArrowUpRight size={19} />
            </a>
          </Tip>
        )
      }
      footer={
        home.myVote === 0 ? (
          <>
            <BigVote label="Nay" onClick={() => onVote(home, NAY)}>
              <NayIcon size={24} />
            </BigVote>
            <BigVote label="Top pick" hot onClick={() => onVote(home, STAR)}>
              <StarIcon size={24} />
            </BigVote>
            <BigVote label="Stay" hot onClick={() => onVote(home, STAY)}>
              <HeartIcon size={26} />
            </BigVote>
          </>
        ) : (
          <>
            <VoteSwitch home={home} onVote={onVote} />
            {!api.demo && (
              <a className={cn(button({ variant: 'primary' }), 'min-w-0 flex-1')} href={link} target="_blank" rel="noopener noreferrer">
                Open on Airbnb <ArrowUpRight size={18} />
              </a>
            )}
          </>
        )
      }
    >
      {!home.photos.length && home.listingId && <Embed home={home} className="mx-auto mt-3 mb-5" />}
      {home.photos.length > 0 && (
        <div className="film -mx-[18px] mt-1 px-[18px]" tabIndex={0} role="group" aria-label="Photos">
          {home.photos.map((url) => (
            <img
              key={url}
              src={photo(url, 720)}
              alt=""
              loading="lazy"
              referrerPolicy="no-referrer"
              className="aspect-3/2 rounded-2xl bg-muted object-cover"
            />
          ))}
        </div>
      )}

      {editing ? (
        <NoteForm home={home} api={api} onDone={() => setEditing(false)} />
      ) : (
        (home.note || mine) && (
          <div className="mt-4 flex items-start gap-1">
            {home.note ? (
              <p className="flex-1 text-[15px] font-medium text-pretty">
                {mine ? '' : `${home.addedByName || 'Someone'}: `}
                {home.note}
              </p>
            ) : (
              <button type="button" className="flex-1 text-left text-[15px] text-muted-foreground hover:text-foreground" onClick={() => setEditing(true)}>
                Tell the group why you like it
              </button>
            )}
            {mine && (
              <IconButton label="Edit note" className="-my-2.5" onClick={() => setEditing(true)}>
                <Pencil size={16} />
              </IconButton>
            )}
          </div>
        )
      )}

      {home.blurb && <p className="mt-3 text-[15px] leading-[1.45] text-pretty">{home.blurb}</p>}
      <Stats home={home} className="mt-4 pt-3.5" />
      <Around home={home} trip={trip} />

      <dl className="mt-5 divide-y border-t">
        {home.rating !== null && (
          <Fact label="Rating">
            ★ {stars(home.rating)}
            {home.reviews ? ` from ${home.reviews.toLocaleString('en-US')} ${home.reviews === 1 ? 'review' : 'reviews'}` : ''}
          </Fact>
        )}
        {trip.members.length > 1 && (
          <Fact label="Added by">{mine ? 'You' : home.addedByName || 'Someone'}</Fact>
        )}
        {home.votes && trip.members.length > 1 && (
          <Fact label="Votes">
            <ul className="grid gap-1.5">
              {trip.members.map((member) => {
                const vote = home.votes?.[member.id] ?? 0;
                return (
                  <li key={member.id} className="flex items-center gap-2">
                    <span className={cn('grid w-5 place-items-center', isYes(vote) ? 'text-brand-ink' : 'text-faint')}>
                      {vote === STAR ? <StarIcon size={16} /> : vote === STAY ? <HeartIcon size={16} /> : vote === NAY ? <NayIcon size={16} /> : '·'}
                    </span>
                    {member.id === trip.me ? 'You' : member.name || 'Someone'}
                    <span className="text-muted-foreground">
                      {vote === STAR ? 'top pick' : vote === STAY ? 'would stay' : vote === NAY ? 'passed' : "hasn't swiped yet"}
                    </span>
                  </li>
                );
              })}
            </ul>
          </Fact>
        )}
      </dl>

      {(owner || mine) && (
        <div className="mt-4 flex flex-wrap items-center gap-2">
          {owner && trip.winnerId !== home.id && home.myVote !== 0 && (
            <Button size="sm" onClick={lockIn}>
              <KeyRound size={15} /> Lock this one in
            </Button>
          )}
          <Button size="sm" variant={sure ? 'danger' : 'text'} className="px-2" onClick={remove} onBlur={() => setSure(false)}>
            <Trash2 size={15} /> {sure ? 'Tap again to remove it' : 'Take it off the list'}
          </Button>
        </div>
      )}
    </Sheet>
  );
}

/** The part of town, a map of it, and what you could walk to. */
function Around({ home, trip }: { home: Home; trip: Trip }) {
  const area = useArea(trip.id, home);
  const { name, town } = placeOf(home, area);
  const { lat, lng } = home;
  const station = home.station ?? area?.station;
  const facts = [eatLine(home.eat ?? area?.eat, 'within a ten minute walk'), station && `Near ${station} station`].filter(Boolean);
  if (!name && lat == null) return null;
  return (
    <section className="mt-5" aria-label="Where it is">
      {name && (
        <h3 className="text-xl tracking-[-0.03em]">
          {name}
          {town && <span className="font-normal text-muted-foreground">, {town}</span>}
        </h3>
      )}
      {facts.length > 0 && <p className="mt-1 text-[15px] text-muted-foreground">{facts.join(' · ')}</p>}
      {lat != null && lng != null && (
        <>
          {area !== null && (
            <div className="relative mt-3 h-60 overflow-hidden rounded-2xl">
              <AreaMap home={home} area={area} homes={trip.homes} big />
            </div>
          )}
          <p className="mt-3 flex flex-wrap gap-2">
            <a className={button({ size: 'sm' })} href={`https://www.google.com/maps/search/?api=1&query=${lat},${lng}`} target="_blank" rel="noopener noreferrer">
              <MapPin size={15} /> Google Maps
            </a>
            <a className={button({ size: 'sm' })} href={`https://www.walkscore.com/score/loc/lat=${lat}/lng=${lng}`} target="_blank" rel="noopener noreferrer">
              <Footprints size={15} /> Walk Score
            </a>
          </p>
          <p className="mt-2 text-[13px] text-muted-foreground">Airbnb shares the exact address once it's booked, so the pin is a block or two off.</p>
        </>
      )}
    </section>
  );
}

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[84px_1fr] gap-3 py-3">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="text-[15px] leading-[1.42]">{children}</dd>
    </div>
  );
}

function BigVote({ label, hot, ...props }: React.ComponentProps<'button'> & { label: string; hot?: boolean }) {
  return (
    <Tip label={label} side="top">
      <button type="button" aria-label={label} className={cn('act size-[52px]', hot && 'text-brand')} {...props} />
    </Tip>
  );
}

const CHOICES = [
  { value: NAY, label: 'Nay', icon: <NayIcon size={17} /> },
  { value: STAY, label: 'Stay', icon: <HeartIcon size={18} /> },
  { value: STAR, label: 'Top pick', icon: <StarIcon size={18} /> },
] as const;

/** Changes a vote you already cast. */
export function VoteSwitch({ home, onVote }: { home: Home; onVote: (home: Home, value: VoteValue) => void }) {
  return (
    <div role="group" aria-label={`Your vote on ${home.title}`} className="flex shrink-0 rounded-xl bg-muted p-[3px]">
      {CHOICES.map(({ value, label, icon }) => (
        <Tip key={value} label={label} side="top">
          <button
            type="button"
            aria-label={label}
            aria-pressed={home.myVote === value}
            onClick={() => home.myVote !== value && onVote(home, value)}
            className={cn(
              'grid h-[38px] w-10 place-items-center rounded-[9px] text-faint transition-colors',
              home.myVote === value && 'bg-card shadow-[0_1px_3px_rgb(0_0_0/0.18)]',
              home.myVote === value && (value === NAY ? 'text-foreground' : 'text-brand-ink'),
            )}
          >
            {icon}
          </button>
        </Tip>
      ))}
    </div>
  );
}

function NoteForm({ home, api, onDone }: { home: Home; api: TripApi; onDone: () => void }) {
  const [note, setNote] = useState(home.note ?? '');
  const [busy, setBusy] = useState(false);
  const save = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    try {
      await api.setNote(home.id, note.trim() || null);
      onDone();
    } catch (error) {
      toast(problem(error));
      setBusy(false);
    }
  };
  return (
    <form className="mt-4 flex gap-2" onSubmit={save}>
      <Input
        autoFocus
        value={note}
        maxLength={LIMITS.note}
        placeholder="It has a sauna"
        aria-label="Note for the group"
        className="h-11"
        onChange={(event) => setNote(event.target.value)}
      />
      <Button type="submit" variant="primary" size="md" disabled={busy}>
        Save
      </Button>
    </form>
  );
}
