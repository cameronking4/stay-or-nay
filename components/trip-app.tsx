'use client';

import { UserPlus } from 'lucide-react';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { load, pickUp, save } from '@/lib/local';
import { isYes, matches, names } from '@/lib/rank';
import { toast } from '@/lib/toast';
import type { Home, Trip, VoteValue } from '@/lib/types';
import { useImports } from '@/lib/use-imports';
import { useTrip, type TripApi } from '@/lib/use-trip';
import { cn } from '@/lib/utils';
import { Avatar } from './avatar';
import { MatchPop, SettledPop } from './celebration';
import { Deck, type DeckHandle } from './deck';
import { HomeSheet } from './home-sheet';
import { HomesTab } from './homes-tab';
import { Logo } from './logo';
import { PartySheet } from './party-sheet';
import { Shortlist } from './shortlist';
import { TripSheet } from './trip-sheet';
import { Button, button } from './ui/button';
import { Sheet } from './ui/sheet';
import { iconClass, IconButton, Tip } from './ui/tip';

type Tab = 'homes' | 'swipe' | 'shortlist';
const TABS: [Tab, string][] = [
  ['homes', 'Homes'],
  ['swipe', 'Swipe'],
  ['shortlist', 'Shortlist'],
];

/** A live trip. */
export function TripApp({ initial }: { initial: Trip }) {
  const api = useTrip(initial);
  if (api.gone) return <Gone why={api.gone} id={initial.id} />;
  return <TripScreen api={api} />;
}

/** The three tabs, and everything that can open on top of them. The demo uses this too. */
export function TripScreen({ api }: { api: TripApi }) {
  const { trip } = api;
  const [tab, setTab] = useState<Tab>(() => firstTab(trip));
  const [openId, setOpenId] = useState<string | null>(null);
  const [sheet, setSheet] = useState<'party' | 'trip' | null>(null);
  const [held, setHeld] = useState(false);
  const [fresh, setFresh] = useState(false);
  const [finishing, setFinishing] = useState(false);
  const deck = useRef<DeckHandle>(null);
  const imports = useImports(api.add);
  const [pop, closePop] = useCelebrations(trip, !held && !openId && !sheet);
  useNews(trip);
  useEffect(() => {
    document.title = `${trip.title} · Stay or Nay`;
  }, [trip.title]);

  // Links that were on their way here when we changed pages.
  const { start } = imports;
  useEffect(() => {
    const incoming = pickUp(trip.id);
    if (!incoming.length) return;
    start(incoming);
    setTab('homes');
  }, [trip.id, start]);

  const go = useCallback((next: Tab, justFinished = false) => {
    setTab(next);
    setFresh(justFinished);
  }, []);

  const left = trip.homes.filter((home) => home.myVote === 0).length;
  const { vote } = api;
  const onDeckVote = useCallback(
    (home: Home, value: VoteValue) => {
      vote(home.id, value);
      if (value === 0 || left !== 1) return;
      // Let the last card leave before the shortlist takes over.
      setFinishing(true);
      setTimeout(() => {
        setFinishing(false);
        go('shortlist', true);
      }, 480);
    },
    [vote, left, go],
  );
  const onVote = useCallback((home: Home, value: VoteValue) => vote(home.id, value), [vote]);
  const onOpen = useCallback((home: Home) => setOpenId(home.id), []);

  const open = trip.homes.find((home) => home.id === openId);
  const popHome = trip.homes.find((home) => home.id === pop?.homeId);

  return (
    <div className="shell">
      <header className="grid h-[52px] shrink-0 grid-cols-[1fr_auto_1fr] items-center px-2">
        <Tip label="Your trips">
          <Link href="/" className={cn(iconClass, 'text-foreground')} aria-label="Your trips">
            <Logo size={22} />
          </Link>
        </Tip>
        <Tabs tab={tab} onChange={go} dot={left > 0 && tab !== 'swipe' ? 'swipe' : null} />
        <Party trip={trip} onClick={() => setSheet('party')} />
      </header>

      <main className="flex min-h-0 flex-1 flex-col">
        {tab === 'homes' && (
          <HomesTab api={api} imports={imports} onOpen={onOpen} onEdit={() => setSheet('trip')} onInvite={() => setSheet('party')} onSwipe={() => go('swipe')} />
        )}
        {tab === 'swipe' &&
          (left > 0 || held || finishing ? (
            <Deck ref={deck} trip={trip} onVote={onDeckVote} onDetails={onOpen} onHold={setHeld} keys={!open && !sheet && !pop} />
          ) : (
            <CaughtUp trip={trip} demo={api.demo} onShortlist={() => go('shortlist')} onHomes={() => go('homes')} />
          ))}
        {tab === 'shortlist' && (
          <Shortlist api={api} fresh={fresh} onOpen={onOpen} onVote={onVote} onInvite={() => setSheet('party')} onSwipe={() => go('swipe')} />
        )}
      </main>

      {open && (
        <HomeSheet
          home={open}
          api={api}
          onClose={() => setOpenId(null)}
          onVote={(home, value) => {
            const inDeck = tab === 'swipe' && home.myVote === 0 && value !== 0;
            if (home.myVote === 0) setOpenId(null);
            if (inDeck) deck.current?.cast(value);
            else onVote(home, value);
          }}
        />
      )}
      {sheet === 'party' && (api.demo ? <DemoSheet onClose={() => setSheet(null)} /> : <PartySheet api={api} onClose={() => setSheet(null)} />)}
      {sheet === 'trip' && <TripSheet api={api} onClose={() => setSheet(null)} />}
      {popHome &&
        pop &&
        (pop.kind === 'match' ? (
          <MatchPop
            home={popHome}
            trip={trip}
            demo={api.demo}
            next={pop.more ? `See all ${pop.more + 1} matches` : left && tab === 'swipe' ? 'Keep swiping' : 'See your matches'}
            onClose={() => {
              closePop();
              if (pop.more || !left || tab !== 'swipe') go('shortlist');
            }}
          />
        ) : (
          <SettledPop
            home={popHome}
            trip={trip}
            demo={api.demo}
            onClose={() => {
              closePop();
              go('shortlist');
            }}
          />
        ))}
    </div>
  );
}

function firstTab(trip: Trip): Tab {
  if (trip.winnerId) return 'shortlist';
  if (!trip.homes.length) return 'homes';
  if (trip.homes.every((home) => home.myVote !== 0)) return 'shortlist';
  const started = trip.homes.some((home) => home.myVote !== 0);
  return started || trip.ownerId !== trip.me || trip.id === 'demo' ? 'swipe' : 'homes';
}

type Pop = { kind: 'match' | 'settled'; homeId: string; more: number };

/**
 * Finds matches (and a locked-in winner) this browser hasn't celebrated yet. Waits until the
 * screen is clear, so a match never lands on top of a card you're holding.
 */
function useCelebrations(trip: Trip, clear: boolean): [Pop | null, () => void] {
  const [pop, setPop] = useState<Pop | null>(null);
  useEffect(() => {
    if (pop || !clear) return;
    const key = `stay-or-nay:seen:${trip.id}`;
    // Long enough for the card to leave the screen.
    const timer = setTimeout(() => {
      const seen = load<string[]>(key, []);
      const matched = matches(trip).map((item) => item.home.id);
      const settled = trip.winnerId ? `winner:${trip.winnerId}` : null;
      const next = matched.filter((id) => !seen.includes(id));
      // Forget the ones that fell apart, so they count again if they come back.
      save(key, [...matched, ...(settled ? [settled] : [])]);
      if (settled && !seen.includes(settled)) setPop({ kind: 'settled', homeId: trip.winnerId!, more: 0 });
      else if (next[0] && !settled) setPop({ kind: 'match', homeId: next[0], more: next.length - 1 });
    }, 380);
    return () => clearTimeout(timer);
  }, [trip, pop, clear]);
  return [pop, useCallback(() => setPop(null), [])];
}

/** Says what other people just did, without giving away how they voted on homes you haven't seen. */
function useNews(trip: Trip) {
  const before = useRef(trip);
  useEffect(() => {
    const old = before.current;
    before.current = trip;
    if (old === trip) return;

    const joined = trip.members.filter((member) => member.id !== trip.me && !old.members.some((other) => other.id === member.id));
    if (joined.length) return toast(`${names(joined)} joined`);

    const added = trip.homes.filter((home) => home.addedBy !== trip.me && !old.homes.some((other) => other.id === home.id));
    if (added[0]) {
      return toast(added.length === 1 ? `${added[0].addedByName || 'Someone'} added ${added[0].title}` : `${added.length} new homes to swipe`);
    }

    const total = trip.homes.length;
    const finished = trip.members.filter(
      (member) =>
        member.id !== trip.me &&
        total > 0 &&
        member.voted >= total &&
        old.members.some((other) => other.id === member.id && other.voted < old.homes.length),
    );
    if (finished.length) return toast(`${names(finished)} finished swiping`);

    // Someone else likes a home you said yes to. Either you just swiped and the answer came back, or they just did.
    const settled = new Set(matches(trip).map((item) => item.home.id));
    for (const home of trip.homes) {
      if (!isYes(home.myVote) || settled.has(home.id)) continue;
      const was = old.homes.find((other) => other.id === home.id)?.votes;
      const fans = trip.members.filter((member) => member.id !== trip.me && isYes(home.votes?.[member.id]) && !isYes(was?.[member.id]));
      if (fans.length) return toast(`${names(fans)} ${fans.length === 1 ? 'likes' : 'like'} ${home.title} too`);
    }
  }, [trip]);
}

function Tabs({ tab, onChange, dot }: { tab: Tab; onChange: (tab: Tab) => void; dot: Tab | null }) {
  return (
    <nav aria-label="Trip" className="flex rounded-full bg-muted p-[3px]">
      {TABS.map(([id, label]) => (
        <button
          key={id}
          type="button"
          aria-current={tab === id ? 'page' : undefined}
          onClick={() => onChange(id)}
          className={cn(
            'relative h-[34px] rounded-full px-3.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground',
            tab === id && 'bg-background text-foreground shadow-[0_1px_3px_rgb(0_0_0/0.12)] dark:bg-border',
          )}
        >
          {label}
          {dot === id && <i className="absolute top-[7px] right-[7px] size-1.5 rounded-full bg-brand" aria-hidden="true" />}
        </button>
      ))}
    </nav>
  );
}

function Party({ trip, onClick }: { trip: Trip; onClick: () => void }) {
  if (trip.members.length < 2) {
    return (
      <IconButton label="Invite your group" className="justify-self-end text-foreground" onClick={onClick}>
        <UserPlus size={20} />
      </IconButton>
    );
  }
  // You last, so on a small screen the faces you see are the people you're waiting on.
  const others = trip.members.filter((member) => member.id !== trip.me);
  const shown = others.slice(0, others.length > 2 ? 1 : 2);
  const more = trip.members.length - 1 - shown.length;
  return (
    <Tip label="Your group">
      <button type="button" aria-label="Your group" className="flex h-10 items-center justify-self-end rounded-xl px-1.5 hover:bg-muted" onClick={onClick}>
        {shown.map((member, i) => (
          <Avatar key={member.id} member={member} homes={trip.homes.length} size={30} className={cn('ring-2 ring-background', i > 0 && '-ml-1.5')} />
        ))}
        {more > 0 && (
          <span className="-ml-1.5 grid size-[30px] place-items-center rounded-full bg-muted text-xs font-semibold ring-2 ring-background">+{more}</span>
        )}
      </button>
    </Tip>
  );
}

function CaughtUp({ trip, demo, onShortlist, onHomes }: { trip: Trip; demo?: boolean; onShortlist: () => void; onHomes: () => void }) {
  const none = !trip.homes.length;
  return (
    <section className="grid flex-1 place-content-center justify-items-center px-6 text-center">
      <h1 className="text-[30px] tracking-[-0.035em]">{none ? 'Nothing to swipe yet' : "You're all caught up"}</h1>
      <p className="mt-2.5 max-w-[34ch] text-muted-foreground">
        {none ? 'Add a few homes first. Anyone in the group can.' : demo ? 'Ready to try it with your own group and real Airbnb links?' : 'New homes land here as people add them.'}
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-2">
        {!none && (
          <Button variant="primary" onClick={onShortlist}>
            See the shortlist
          </Button>
        )}
        {demo ? (
          <Link href="/" className={button({ variant: 'secondary' })}>
            Start your own trip
          </Link>
        ) : (
          <Button variant={none ? 'primary' : 'secondary'} onClick={onHomes}>
            Add homes
          </Button>
        )}
      </div>
    </section>
  );
}

function DemoSheet({ onClose }: { onClose: () => void }) {
  return (
    <Sheet small title="This is the demo" onClose={onClose}>
      <p className="text-muted-foreground">
        Maya and Theo aren't real, and neither are the homes. In your own trip this is where you invite people and see how far along they are.
      </p>
      <Link href="/" className={cn(button({ variant: 'primary' }), 'mt-4 w-full')}>
        Start your own trip
      </Link>
    </Sheet>
  );
}

function Gone({ why, id }: { why: 'deleted' | 'removed'; id: string }) {
  return (
    <main className="shell place-content-center items-center justify-center px-6 text-center">
      <h1 className="text-[30px] tracking-[-0.035em]">{why === 'deleted' ? 'This trip was deleted' : "You're not in this trip any more"}</h1>
      <p className="mt-2.5 max-w-[34ch] text-muted-foreground">
        {why === 'deleted' ? 'The person who started it took it down.' : 'If that was a mistake, you can join again with the same link.'}
      </p>
      <div className="mt-6 flex gap-2">
        {why === 'removed' && (
          <a href={`/t/${id}`} className={button({ variant: 'primary' })}>
            Join again
          </a>
        )}
        <Link href="/" className={button()}>
          Your trips
        </Link>
      </div>
    </main>
  );
}
