'use client';

import { ArrowUpRight, BellRing, Download, KeyRound, Plus, UserPlus } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { bookingUrl } from '@/lib/airbnb';
import { problem } from '@/lib/api';
import { formatStay } from '@/lib/dates';
import { where } from '@/lib/place';
import { names, shortlist, type Standing } from '@/lib/rank';
import { matchShareText, share, shareRecapCard, tripLink } from '@/lib/share';
import { toast } from '@/lib/toast';
import { NAY, STAR, STAY, type Home, type Trip, type VoteValue } from '@/lib/types';
import type { TripApi } from '@/lib/use-trip';
import { cn, count } from '@/lib/utils';
import { Cover, Rating, sizes } from './home-bits';
import { Button, button } from './ui/button';
import { IconButton } from './ui/tip';
import { HeartIcon, NayIcon, StarIcon } from './vote-icons';

type Props = {
  api: TripApi;
  /** Just finished swiping, so the cards rise in one after another. */
  fresh: boolean;
  onOpen: (home: Home) => void;
  onVote: (home: Home, value: VoteValue) => void;
  onInvite: () => void;
  onSwipe: () => void;
};

export function Shortlist({ api, fresh, onOpen, onVote, onInvite, onSwipe }: Props) {
  const { trip } = api;
  const all = shortlist(trip);
  const winner = trip.homes.find((home) => home.id === trip.winnerId);
  const list = all.filter((item) => item.home.id !== winner?.id);
  const group = (state: Standing['state']) => list.filter((item) => item.state === state);
  const [matched, open, split, out] = [group('match'), group('open'), group('split'), group('out')];
  const left = trip.homes.length - all.length;
  const others = trip.members.filter((member) => member.id !== trip.me);
  const behind = others.filter((member) => member.voted < trip.homes.length);
  const { title, text } = headline(trip, all, behind);
  const pair = trip.members.length === 2;

  if (!all.length && !winner) {
    return (
      <section className="grid flex-1 place-content-center justify-items-center px-6 text-center" aria-label="Shortlist">
        <h1 className="text-[30px] tracking-[-0.035em]">Swipe first</h1>
        <p className="mt-2.5 max-w-[34ch] text-muted-foreground">
          Then you'll see how everyone else voted, and where you all agree.
        </p>
        {trip.homes.length > 0 && (
          <Button variant="primary" className="mt-6 px-8" onClick={onSwipe}>
            Start swiping
          </Button>
        )}
      </section>
    );
  }

  const nudge = () => share(`We're waiting on your swipes for ${trip.title}.`, tripLink(trip));

  return (
    <>
      <section className="scroller" aria-label="Shortlist">
        <div className="mx-auto max-w-[620px] px-4 pt-3.5 pb-8">
          {winner ? (
            <Winner home={winner} api={api} onOpen={onOpen} />
          ) : (
            <header className="px-1.5 pt-2.5 pb-5 text-center">
              <h1 className="text-[clamp(38px,11vw,60px)] leading-none tracking-[-0.045em]">{title}</h1>
              <p className="mx-auto mt-3 max-w-[38ch] text-base text-pretty text-muted-foreground">{text}</p>
            </header>
          )}

          {matched.length > 0 && winner && <Heading>You also matched on</Heading>}
          {matched.map((item, i) => (
            <MatchCard
              key={item.home.id}
              item={item}
              api={api}
              big={i === 0 && !winner}
              onOpen={onOpen}
              className={fresh ? 'rise' : ''}
              delay={Math.min(i, 3) * 0.1}
            />
          ))}

          {open.length > 0 && (
            <>
              <Heading>{others.length ? 'Still in the running' : 'You would stay'}</Heading>
              {open.map(({ home, yes, waiting }) => (
                <Row
                  key={home.id}
                  home={home}
                  onOpen={onOpen}
                  sub={others.length ? `${said(trip, home, yes)}. Waiting on ${names(waiting)}` : where(home) || sizes(home)}
                >
                  <IconButton label="Drop it" onClick={() => onVote(home, NAY)}>
                    <NayIcon size={18} strokeWidth={2} />
                  </IconButton>
                </Row>
              ))}
            </>
          )}

          {split.length > 0 && (
            <>
              <Heading>{pair ? 'One of you liked' : 'Some of you liked'}</Heading>
              {split.map(({ home, yes }) => (
                <Row key={home.id} home={home} onOpen={onOpen} sub={said(trip, home, yes)}>
                  {home.myVote === NAY ? (
                    <Button size="sm" onClick={() => onVote(home, STAY)}>
                      <HeartIcon size={16} /> Me too
                    </Button>
                  ) : (
                    <IconButton label="Drop it" onClick={() => onVote(home, NAY)}>
                      <NayIcon size={18} strokeWidth={2} />
                    </IconButton>
                  )}
                </Row>
              ))}
            </>
          )}

          {out.length > 0 && (
            <>
              <Heading>{!others.length ? 'You passed' : out.some((item) => item.waiting.length) ? 'Passed so far' : pair ? 'You both passed' : 'No takers'}</Heading>
              <p className="text-sm text-muted-foreground">
                {out.map(({ home }, i) => (
                  <span key={home.id}>
                    {i > 0 && ', '}
                    <button type="button" className="text-left hover:text-foreground hover:underline" onClick={() => onOpen(home)}>
                      {home.title}
                    </button>
                  </span>
                ))}
              </p>
            </>
          )}
        </div>
      </section>

      {!winner && (left > 0 || !others.length || behind.length > 0 || api.demo) && (
        <footer className="dock">
          <div className="mx-auto flex max-w-[620px] gap-2">
            {left > 0 ? (
              <Button variant="primary" className="flex-1" onClick={onSwipe}>
                Swipe {count(left, 'more home', 'more homes')}
              </Button>
            ) : !others.length ? (
              <Button variant="primary" className="flex-1" onClick={onInvite}>
                <UserPlus size={18} /> Invite your group
              </Button>
            ) : api.demo ? (
              <Link href="/" className={cn(button({ variant: 'primary' }), 'flex-1')}>
                <Plus size={18} /> Start your own trip
              </Link>
            ) : (
              <Button className="flex-1" onClick={nudge}>
                <BellRing size={17} /> Nudge {behind.length === 1 ? names(behind) : 'the others'}
              </Button>
            )}
          </div>
        </footer>
      )}
    </>
  );
}

/** "Your top pick", "Sam and Priya would stay" */
function said(trip: Trip, home: Home, yes: { id: string; name: string }[]): string {
  const you = yes.some((member) => member.id === trip.me);
  const rest = yes.filter((member) => member.id !== trip.me);
  if (you && !rest.length) return home.myVote === STAR ? 'Your top pick' : "You'd stay";
  return `${names([...(you ? [{ name: 'You' }] : []), ...rest])} would stay`;
}

function headline(trip: Trip, list: Standing[], behind: { name: string }[]): { title: string; text: string } {
  const total = trip.homes.length;
  const liked = list.filter((item) => item.home.myVote > NAY).length;
  const matched = list.filter((item) => item.state === 'match').length;
  const waiting = behind.length ? `${names(behind)} ${behind.length === 1 ? 'is' : 'are'} still swiping.` : '';
  if (trip.members.length < 2) {
    return { title: 'Your picks are in', text: `You'd stay in ${liked} of ${total}. Invite your group and they'll swipe without seeing what you chose.` };
  }
  if (matched) return { title: count(matched, 'match', 'matches'), text: waiting || mood(trip, list) };
  if (waiting) return { title: 'Your picks are in', text: `${waiting} Matches show up here the moment they happen.` };
  return { title: 'No match yet', text: "Say yes to something one of the others liked and it's a match. Or add a few more homes." };
}

function mood(trip: Trip, list: Standing[]): string {
  const total = trip.homes.length;
  const agreed = list.filter((item) => item.yes.length === 0 || item.nays.length === 0).length;
  const feeling = agreed === total ? 'Same brain.' : agreed >= total * 0.7 ? 'Very in sync.' : agreed >= total * 0.45 ? 'A healthy debate.' : 'Opposites attract.';
  return `You agreed on ${agreed} of ${total}. ${feeling}`;
}

const Heading = ({ children }: { children: string }) => <h2 className="mt-7 mb-1 px-0.5 text-[17px]">{children}</h2>;

function MatchCard({
  item,
  api,
  big,
  onOpen,
  className,
  delay,
}: {
  item: Standing;
  api: TripApi;
  big: boolean;
  onOpen: (home: Home) => void;
  className: string;
  delay: number;
}) {
  const { home, stars } = item;
  const { trip } = api;
  const [fan] = stars;
  const pick =
    stars.length === trip.members.length
      ? `Top pick for ${stars.length === 2 ? 'both' : 'all'} of you`
      : stars.length > 1
        ? `Top pick for ${names(stars.map((member) => ({ name: member.id === trip.me ? 'you' : member.name })))}`
        : fan && (fan.id === trip.me ? 'Your top pick' : `${fan.name || 'Someone'}'s top pick`);
  return (
    <article className={cn('mt-3 overflow-hidden rounded-[22px] border bg-card', className)} style={{ animationDelay: `${delay}s` }}>
      <button type="button" className={cn('relative block w-full', big ? 'aspect-3/2' : 'aspect-16/10')} onClick={() => onOpen(home)} aria-label={`Details for ${home.title}`}>
        <Cover url={home.photos[0]} width={960} className="size-full" />
        {pick && (
          <span className="absolute bottom-3 left-3 inline-flex items-center gap-1.5 rounded-[9px] bg-brand px-[11px] py-[5px] text-[13px] font-semibold text-brand-foreground">
            <StarIcon size={15} />
            {pick}
          </span>
        )}
      </button>
      <div className="px-4 pt-3.5 pb-4">
        <div className="flex items-baseline gap-2.5">
          <h2 className="min-w-0 flex-1 text-xl">{home.title}</h2>
          <Rating home={home} />
        </div>
        <p className="mt-0.5 text-sm text-muted-foreground">
          {where(home)}
          {where(home) && sizes(home) && <br />}
          {sizes(home)}
        </p>
        <div className="mt-3.5 flex gap-2 *:flex-1">
          {trip.ownerId === trip.me ? (
            <LockIn home={home} api={api} />
          ) : (
            <Button size="sm" onClick={() => onOpen(home)}>
              Details
            </Button>
          )}
          {!api.demo && (
            <a className={button({ variant: 'primary', size: 'sm' })} href={bookingUrl(home.listingId, trip)} target="_blank" rel="noopener noreferrer">
              Open on Airbnb <ArrowUpRight size={16} />
            </a>
          )}
        </div>
      </div>
    </article>
  );
}

/** Two taps, because everyone gets told. */
function LockIn({ home, api }: { home: Home; api: TripApi }) {
  const [sure, setSure] = useState(false);
  const tap = async () => {
    if (!sure) return setSure(true);
    try {
      await api.setWinner(home.id);
    } catch (error) {
      toast(problem(error));
    }
  };
  return (
    <Button size="sm" onClick={tap} onBlur={() => setSure(false)}>
      {sure ? (
        'Tap to confirm'
      ) : (
        <>
          <KeyRound size={15} /> Lock it in
        </>
      )}
    </Button>
  );
}

function Winner({ home, api, onOpen }: { home: Home; api: TripApi; onOpen: (home: Home) => void }) {
  const { trip } = api;
  const dates = formatStay(trip.checkIn, trip.checkOut);
  const reopen = async () => {
    try {
      await api.setWinner(null);
    } catch (error) {
      toast(problem(error));
    }
  };
  return (
    <article>
      <header className="px-1.5 pt-2.5 pb-5 text-center">
        <h1 className="text-[clamp(34px,9vw,48px)] leading-none tracking-[-0.045em] text-balance">You're staying here</h1>
        {dates && <p className="mt-3 text-base text-muted-foreground">{dates}</p>}
      </header>
      <div className="overflow-hidden rounded-[22px] border bg-card">
        <button type="button" className="block aspect-3/2 w-full" onClick={() => onOpen(home)} aria-label={`Details for ${home.title}`}>
          <Cover url={home.photos[0]} width={960} className="size-full" />
        </button>
        <div className="px-4 pt-3.5 pb-4">
          <div className="flex items-baseline gap-2.5">
            <h2 className="min-w-0 flex-1 text-xl">{home.title}</h2>
            <Rating home={home} />
          </div>
          <p className="mt-0.5 text-sm text-muted-foreground">
            {where(home)}
            {where(home) && sizes(home) && <br />}
            {sizes(home)}
          </p>
          <div className="mt-3.5 flex flex-wrap gap-2">
            {!api.demo && (
              <>
                <Button size="md" className="flex-1" onClick={() => share(matchShareText(home, trip, true), tripLink(trip))}>
                  Tell the group
                </Button>
                <a className={cn(button({ variant: 'primary', size: 'md' }), 'flex-1')} href={bookingUrl(home.listingId, trip)} target="_blank" rel="noopener noreferrer">
                  Book on Airbnb <ArrowUpRight size={16} />
                </a>
              </>
            )}
            <Button size="md" className={api.demo ? 'flex-1' : 'px-3.5'} aria-label="Save recap card" onClick={() => shareRecapCard(home, trip, true)}>
              <Download size={16} />
              {api.demo && 'Save recap card'}
            </Button>
          </div>
        </div>
      </div>
      {trip.ownerId === trip.me && (
        <p className="mt-3 text-center">
          <Button variant="text" size="md" onClick={reopen}>
            Changed your mind? Open voting again
          </Button>
        </p>
      )}
      <div className="mt-6 flex items-center justify-between gap-3 rounded-2xl border bg-card px-4 py-3.5">
        <div className="min-w-0">
          <p className="text-sm font-semibold">{api.demo ? 'Like how that felt?' : 'Planning another trip?'}</p>
          <p className="text-xs text-muted-foreground">Free, blind voting for your next group stay.</p>
        </div>
        <Link href="/" className={cn(button({ variant: api.demo ? 'primary' : 'secondary', size: 'sm' }), 'shrink-0')}>
          Start a trip
        </Link>
      </div>
    </article>
  );
}

function Row({ home, sub, onOpen, children }: { home: Home; sub: string; onOpen: (home: Home) => void; children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-3 border-t py-2.5 first-of-type:border-t-0">
      <button type="button" className="flex min-w-0 flex-1 items-center gap-3 text-left" onClick={() => onOpen(home)}>
        <Cover url={home.photos[0]} width={240} className="h-[52px] w-[68px] shrink-0 rounded-[11px]" />
        <span className="min-w-0 flex-1">
          <b className="line-clamp-2 leading-tight font-semibold tracking-[-0.01em]">{home.title}</b>
          <span className="mt-0.5 line-clamp-2 text-[13px] text-muted-foreground">{sub}</span>
        </span>
      </button>
      {children}
    </div>
  );
}
