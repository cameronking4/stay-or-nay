'use client';

import { Info, Undo2 } from 'lucide-react';
import { useCallback, useDeferredValue, useEffect, useEffectEvent, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState, type Ref } from 'react';
import { afterPaint } from '@/lib/after-paint';
import { cn } from '@/lib/utils';
import { load, save } from '@/lib/local';
import { deckOrder } from '@/lib/rank';
import { toast } from '@/lib/toast';
import { NAY, STAR, STAY, type Home, type Trip, type VoteValue } from '@/lib/types';
import { SwipeCard, toss, type Cast } from './swipe-card';
import { Tip } from './ui/tip';
import { HeartIcon, NayIcon, StarIcon } from './vote-icons';

export type DeckHandle = { cast: (value: Cast) => void };

type Props = {
  trip: Trip;
  onVote: (home: Home, value: VoteValue) => void;
  onDetails: (home: Home) => void;
  /** True while a card is being held, so nothing pops up under a finger. */
  onHold: (held: boolean) => void;
  /** Off while something covers the deck, so the arrow keys don't swipe behind it. */
  keys: boolean;
  ref?: Ref<DeckHandle>;
};

export const TAUGHT = 'stay-or-nay:taught';
const WORDS = { [NAY]: 'Nay', [STAY]: 'Stay', [STAR]: 'Top pick' } as const;

export function Deck({ trip, onVote, onDetails, onHold, keys, ref }: Props) {
  const stack = useRef<HTMLDivElement>(null);
  const [order, setOrder] = useState(() => unswiped(trip));
  const [gone, setGone] = useState<string[]>([]);
  const [back, setBack] = useState<{ id: string; from: VoteValue } | null>(null);
  const [page, setPage] = useState({ id: '', index: 0 });
  const [mapId, setMapId] = useState<string | null>(null);
  const [hit, setHit] = useState<Cast | null>(null);
  const [said, setSaid] = useState('');
  // What you swiped since the page opened, so undo never depends on whose clock is right.
  const history = useRef<string[]>([]);

  const homes = useMemo(() => new Map(trip.homes.map((home) => [home.id, home])), [trip.homes]);

  // Keep the pile as it was dealt. Homes added while you swipe go to the bottom, never on top of the one you're looking at.
  const pile = useMemo(() => {
    const left = order.filter((id) => homes.get(id)?.myVote === 0);
    return [...left, ...unswiped(trip).filter((id) => !order.includes(id))];
  }, [order, homes, trip]);
  if (pile.length !== order.length || pile.some((id, i) => id !== order[i])) setOrder(pile);

  // The other homes on a map can wait a moment. Dealing the next card can't.
  const around = useDeferredValue(trip.homes);
  const me = trip.members.length > 1 ? trip.me : null;

  const top = homes.get(pile[0] ?? '');
  /** The home that's on its way out, until the next one is on top. */
  const leaving = useRef<string | null>(null);
  useLayoutEffect(() => {
    leaving.current = null;
  }, [top?.id]);
  const index = page.id === top?.id ? page.index : 0;
  const swiped = useMemo(
    () =>
      trip.homes
        .filter((home) => home.myVote !== 0)
        .sort((a, b) => Date.parse(a.myVotedAt ?? '') - Date.parse(b.myVotedAt ?? '')),
    [trip.homes],
  );

  const cast = useCallback(
    (home: Home, value: Cast, dx = 0, dy = 0) => {
      if (leaving.current === home.id) return;
      leaving.current = home.id;
      const card = stack.current?.querySelector<HTMLElement>(`[data-home="${home.id}"]`);
      if (stack.current && card) toss(stack.current, card, value, dx, dy);
      navigator.vibrate?.(value === NAY ? 8 : 14);
      afterPaint(() => {
        setGone((ids) => [...ids.filter((id) => id !== home.id), home.id]);
        setTimeout(() => setGone((ids) => ids.filter((id) => id !== home.id)), 640);
        setHit(value);
        setTimeout(() => setHit(null), 160);
        setSaid(`${WORDS[value]}: ${home.title}`);
        history.current.push(home.id);
        onVote(home, value);
      });
    },
    [onVote],
  );

  const flip = useCallback((home: Home, to: number) => setPage({ id: home.id, index: to }), []);
  const showMap = useCallback((home: Home, open: boolean) => setMapId(open ? home.id : null), []);

  const undo = () => {
    const recent = homes.get(history.current.pop() ?? '');
    const last = recent?.myVote ? recent : swiped.at(-1);
    if (!last) return;
    setBack({ id: last.id, from: last.myVote });
    setGone((ids) => ids.filter((id) => id !== last.id));
    setOrder([last.id, ...pile]);
    setSaid(`Back to ${last.title}`);
    onVote(last, 0);
  };

  // People who joined by link saw how it works on the way in. Whoever started the trip didn't.
  useEffect(() => {
    if (load(TAUGHT, false)) return;
    save(TAUGHT, true);
    toast('Right to stay, left to pass, up for your one top pick');
  }, []);

  useImperativeHandle(ref, () => ({ cast: (value) => top && cast(top, value) }), [cast, top]);

  // An effect event always sees the card that's on top now, however fast the keys come.
  const press = useEffectEvent((event: KeyboardEvent) => {
    const target = event.target as HTMLElement;
    if (event.metaKey || event.ctrlKey || event.altKey || target.matches('input,textarea,[role="tab"]')) return;
    const vote = { ArrowLeft: NAY, ArrowRight: STAY, ArrowUp: STAR }[event.key] as Cast | undefined;
    const space = event.key === ' ' && !target.matches('button,a');
    if (vote && top) {
      if (!event.repeat) cast(top, vote);
    } else if (event.key === 'Backspace' || event.key === 'z') undo();
    else if (event.key === 'i' && top) onDetails(top);
    else if ((space || event.key === 'ArrowDown') && top?.photos.length) flip(top, (index + 1) % top.photos.length);
    else if (event.key === 'm' && top) showMap(top, mapId !== top.id);
    else return;
    event.preventDefault();
  });
  useEffect(() => {
    if (!keys) return;
    const listen = (event: KeyboardEvent) => press(event);
    window.addEventListener('keydown', listen);
    return () => window.removeEventListener('keydown', listen);
  }, [keys]);

  const cards = [
    ...gone.filter((id) => !pile.includes(id)).map((id) => ({ id, place: 'gone' as const })),
    ...pile.slice(0, 3).map((id, i) => ({ id, place: i as 0 | 1 | 2 })),
  ];

  return (
    <section className="flex min-h-0 flex-1 flex-col items-center justify-center px-3 pb-[calc(6px+env(safe-area-inset-bottom))]" aria-label="Swipe">
      <Progress swiped={swiped} total={trip.homes.length} left={pile.length} />
      <div ref={stack} className="stack">
        {cards.map(({ id, place }) => {
          const home = homes.get(id);
          return (
            home && (
              <SwipeCard
                key={id}
                tripId={trip.id}
                home={home}
                homes={around}
                place={place}
                index={page.id === id ? page.index : 0}
                mapOpen={mapId === id}
                me={me}
                stack={stack}
                returning={back?.id === id ? back.from : undefined}
                onCast={cast}
                onFlip={flip}
                onMap={showMap}
                onDetails={onDetails}
                onGrab={onHold}
              />
            )
          );
        })}
      </div>
      <div className="flex h-[74px] shrink-0 items-center justify-center gap-3.5 [@media(max-height:640px)]:h-[62px]">
        <Act label="Undo" size="sm" disabled={!swiped.length} onClick={undo}>
          <Undo2 size={19} />
        </Act>
        <Act label="Nay" size="lg" hit={hit === NAY} disabled={!top} onClick={() => top && cast(top, NAY)}>
          <NayIcon size={28} />
        </Act>
        <Act label="Top pick" size="md" hot hit={hit === STAR} disabled={!top} onClick={() => top && cast(top, STAR)}>
          <StarIcon size={25} />
        </Act>
        <Act label="Stay" size="lg" hot hit={hit === STAY} disabled={!top} onClick={() => top && cast(top, STAY)}>
          <HeartIcon size={30} />
        </Act>
        <Act label="Details" size="sm" disabled={!top} onClick={() => top && onDetails(top)}>
          <Info size={20} />
        </Act>
      </div>
      <Keys />
      <p className="sr-only" aria-live="polite">
        {said}
      </p>
    </section>
  );
}

const unswiped = (trip: Trip) =>
  deckOrder(trip)
    .filter((home) => home.myVote === 0)
    .map((home) => home.id);

function Act({
  label,
  size,
  hot,
  hit,
  ...props
}: React.ComponentProps<'button'> & { label: string; size: 'sm' | 'md' | 'lg'; hot?: boolean; hit?: boolean }) {
  return (
    <Tip label={label} side="top">
      <button
        type="button"
        aria-label={label}
        data-hit={hit ? '' : undefined}
        className={cn(
          'act',
          size === 'lg' && 'size-16 [@media(max-height:640px)]:size-14',
          size === 'md' && 'size-[52px] [@media(max-height:640px)]:size-[46px]',
          size === 'sm' && 'size-[42px] border-transparent bg-muted text-muted-foreground',
          hot && 'text-brand',
        )}
        {...props}
      />
    </Tip>
  );
}

/** On a laptop the keyboard is faster than the mouse, so say what the keys do. */
function Keys() {
  const keys: [string, string][] = [
    ['←', 'Nay'],
    ['→', 'Stay'],
    ['↑', 'Top pick'],
    ['Space', 'Photos'],
    ['M', 'Map'],
  ];
  return (
    <ul className="keys" aria-label="Keyboard shortcuts">
      {keys.map(([key, does]) => (
        <li key={key}>
          <kbd>{key}</kbd> {does}
        </li>
      ))}
    </ul>
  );
}

/** A dot per home, or a bar when there are too many to count at a glance. */
function Progress({ swiped, total, left }: { swiped: Home[]; total: number; left: number }) {
  const at = Math.min(total, swiped.length + 1);
  return (
    <div className="flex h-[22px] shrink-0 items-center gap-[7px] text-[13px] text-muted-foreground tabular-nums">
      {total <= 14 ? (
        <span className="flex items-center gap-[7px]" aria-hidden="true">
          {swiped.map((home) =>
            home.myVote === STAR ? (
              <StarIcon key={home.id} size={14} className="-mx-0.5 text-brand" />
            ) : (
              <i key={home.id} className={cn('size-[9px] rounded-full', home.myVote === STAY ? 'bg-brand' : 'bg-faint')} />
            ),
          )}
          {Array.from({ length: left }, (_, i) => (
            <i
              key={i}
              className={cn(
                'size-[9px] rounded-full',
                i === 0 ? 'shadow-[inset_0_0_0_1.5px_var(--foreground),0_0_0_3px_var(--muted)]' : 'shadow-[inset_0_0_0_1.5px_var(--faint)]',
              )}
            />
          ))}
        </span>
      ) : (
        <span className="h-1 w-40 overflow-hidden rounded-full bg-muted" aria-hidden="true">
          <i className="block h-full rounded-full bg-brand transition-[width] duration-300" style={{ width: `${(swiped.length / total) * 100}%` }} />
        </span>
      )}
      <span className="ml-1.5">
        {at} of {total}
      </span>
    </div>
  );
}
