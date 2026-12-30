'use client';

import { memo, startTransition, useEffect, useLayoutEffect, useRef, useState, type MouseEvent, type PointerEvent, type RefObject } from 'react';
import { afterPaint } from '@/lib/after-paint';
import { useArea } from '@/lib/use-area';
import { cn } from '@/lib/utils';
import { NAY, STAR, STAY, type Home, type VoteValue } from '@/lib/types';
import { CardFace, fetchPhoto } from './card-face';
import { StarIcon } from './vote-icons';

export type Cast = Exclude<VoteValue, 0>;

type Props = {
  tripId: string;
  home: Home;
  /** Every home in the trip, for the map. */
  homes: Home[];
  /** 0 is the card you can swipe. 1 and 2 peek out behind it. */
  place: 0 | 1 | 2 | 'gone';
  /** Which photo is showing. */
  index: number;
  /** The map and the photo have swapped places. */
  mapOpen: boolean;
  /** Your id, or null when you're planning alone and there's no point in saying who found it. */
  me: string | null;
  stack: RefObject<HTMLDivElement | null>;
  /** Set when the card is coming back after an undo: where it flew off to. */
  returning: VoteValue | undefined;
  onCast: (home: Home, value: Cast, dx: number, dy: number) => void;
  onFlip: (home: Home, to: number) => void;
  onMap: (home: Home, open: boolean) => void;
  onDetails: (home: Home) => void;
  onGrab: (held: boolean) => void;
};

type Grab = {
  id: number;
  x0: number;
  y0: number;
  x: number;
  y: number;
  at: number;
  dx: number;
  dy: number;
  vx: number;
  vy: number;
  moved: boolean;
  /** How wide the card is. */
  wide: number;
  /** Cards held near the bottom tip the other way, like a real one would. */
  side: 1 | -1;
};

/**
 * One card in the pile: the gesture, and the stamps that come up with it. While a finger is on it,
 * everything is written straight to the element's style, so React never renders in the middle of a
 * drag. What's on the card is in CardFace, which has nothing to do when the pile moves up.
 */
export const SwipeCard = memo(function SwipeCard({
  tripId,
  home,
  homes,
  place,
  index,
  mapOpen,
  me,
  stack,
  returning,
  onCast,
  onFlip,
  onMap,
  onDetails,
  onGrab,
}: Props) {
  const card = useRef<HTMLElement>(null);
  const grab = useRef<Grab | null>(null);
  const dragged = useRef(false);
  const area = useArea(tripId, home);
  const filled = useFilled(place);

  useLayoutEffect(() => {
    const el = card.current;
    if (!el) return;
    // It may have come up to meet a swipe. From here its new place says where it goes.
    el.style.removeProperty('--pull');
    // Back on the pile while it was still on its way out: after an undo, or a vote that didn't take.
    if (place !== 'gone' && el.dataset.leaving !== undefined) recall(el);
  }, [place]);

  // Slide back in from the side it left on.
  useLayoutEffect(() => {
    const el = card.current;
    if (!el || returning === undefined) return;
    el.style.transition = 'none';
    el.style.transform = offstage(returning);
    el.getBoundingClientRect();
    el.style.transition = '';
    el.style.transform = '';
    // Only on arrival. `returning` never changes while the card is on screen.
  }, []);

  const coming = place === 0 ? home.photos[index + 1] : undefined;
  useEffect(() => {
    if (coming) fetchPhoto(coming);
  }, [coming]);

  const paint = (dx: number, dy: number) => {
    const up = dy < -30 && Math.abs(dx) < 70;
    const ink = (value: number) => Math.min(1, Math.max(0, value));
    stamp(card.current, up ? 0 : ink((dx - 18) / 80), up ? 0 : ink((-dx - 18) / 80), up ? ink((-dy - 30) / 70) : 0);
    pullUp(stack.current, Math.min(1, Math.hypot(dx, dy) / 150));
  };

  const down = (event: PointerEvent<HTMLElement>) => {
    dragged.current = false;
    if (place !== 0 || grab.current || event.button || event.currentTarget.dataset.leaving !== undefined) return;
    const box = event.currentTarget.getBoundingClientRect();
    grab.current = {
      id: event.pointerId,
      x0: event.clientX,
      y0: event.clientY,
      x: event.clientX,
      y: event.clientY,
      at: event.timeStamp,
      dx: 0,
      dy: 0,
      vx: 0,
      vy: 0,
      moved: false,
      wide: box.width,
      side: event.clientY > box.top + box.height * 0.62 ? -1 : 1,
    };
  };

  const move = (event: PointerEvent<HTMLElement>) => {
    const now = grab.current;
    if (!now || now.id !== event.pointerId) return;
    now.dx = event.clientX - now.x0;
    now.dy = event.clientY - now.y0;
    if (!now.moved) {
      if (Math.hypot(now.dx, now.dy) < 7) return;
      // The mouse let go somewhere we couldn't hear it.
      if (event.pointerType === 'mouse' && !event.buttons) return void (grab.current = null);
      now.moved = true;
      if (stack.current) stack.current.dataset.dragging = '';
      afterPaint(() => onGrab(true));
      // Not before, or a tap would never reach the buttons on the card.
      try {
        event.currentTarget.setPointerCapture(event.pointerId);
      } catch {
        // Test tools send pointers the browser doesn't know about.
      }
    }
    const elapsed = Math.max(1, event.timeStamp - now.at);
    now.vx = 0.7 * now.vx + (0.3 * (event.clientX - now.x)) / elapsed;
    now.vy = 0.7 * now.vy + (0.3 * (event.clientY - now.y)) / elapsed;
    now.x = event.clientX;
    now.y = event.clientY;
    now.at = event.timeStamp;
    const y = now.dy > 0 ? now.dy * 0.35 : now.dy * 0.85;
    // A wide card tips less for the same pull.
    const tilt = (now.side * now.dx * 16) / now.wide;
    event.currentTarget.style.transform = `translate(${now.dx}px, ${y}px) rotate(${tilt}deg)`;
    paint(now.dx, now.dy);
  };

  const up = (event: PointerEvent<HTMLElement>) => {
    const now = grab.current;
    if (!now || now.id !== event.pointerId) return;
    grab.current = null;
    if (!now.moved) return;
    dragged.current = true;
    delete stack.current?.dataset.dragging;
    afterPaint(() => onGrab(false));
    const { dx, dy, vx, vy } = now;
    if (event.type !== 'pointercancel') {
      const far = Math.min(120, now.wide * 0.28);
      if ((dy < -95 && Math.abs(dx) < 75) || (vy < -0.7 && dy < -45 && Math.abs(dx) < 60)) return onCast(home, STAR, dx, dy);
      if (Math.abs(dx) > far || (Math.abs(vx) > 0.55 && Math.abs(dx) > 34 && vx * dx > 0)) return onCast(home, dx > 0 ? STAY : NAY, dx, dy);
    }
    event.currentTarget.style.transform = '';
    paint(0, 0);
  };

  /** Letting go of a drag also counts as a click to the browser. Not to us. */
  const settle = (event: MouseEvent) => {
    if (!dragged.current) return;
    dragged.current = false;
    event.preventDefault();
    event.stopPropagation();
  };

  const hasMap = home.lat != null && home.lng != null && area !== null;
  const swapped = hasMap && mapOpen;

  return (
    <article
      ref={card}
      data-home={home.id}
      data-map={hasMap ? (swapped ? 'open' : 'side') : undefined}
      data-more={home.photos.length > 1 ? '' : undefined}
      aria-label={home.title}
      inert={place !== 0}
      className={cn('swipe', place === 'gone' ? 'gone' : `at-${place}`)}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
      onClickCapture={settle}
    >
      {filled && (
        <CardFace home={home} homes={homes} area={area} hasMap={hasMap} swapped={swapped} index={index} me={me} onFlip={onFlip} onMap={onMap} onDetails={onDetails} />
      )}
      <i className="tint yes" />
      <i className="tint no" />
      <span className="stamp yes">Stay</span>
      <span className="stamp no">Nay</span>
      <span className="stamp star">
        <StarIcon size={26} />
        Top pick
      </span>
    </article>
  );
});

/** The third card only shows its edge, so what's on it can wait until nothing is moving. */
function useFilled(place: Props['place']): boolean {
  const [filled, setFilled] = useState(place !== 2);
  useEffect(() => {
    if (filled) return;
    const timer = setTimeout(() => startTransition(() => setFilled(true)), 600);
    return () => clearTimeout(timer);
  }, [filled]);
  return filled || place !== 2;
}

/** How far each stamp has come up, from 0 to 1. */
const stamp = (card: HTMLElement | null, yes: number, no: number, star: number) => {
  const set = (name: string, value: number) =>
    card?.querySelectorAll<HTMLElement>(name).forEach((el) => {
      el.style.opacity = String(value);
      if (el.matches('.stamp')) el.style.scale = String(0.82 + 0.18 * value);
    });
  set(':scope > .yes', yes);
  set(':scope > .no', no);
  set(':scope > .star', star);
};

/** How far the next card has come up to take the top one's place, from 0 to 1. */
const pullUp = (stack: HTMLElement | null, amount: number) =>
  stack?.querySelector<HTMLElement>(':scope > .at-1')?.style.setProperty('--pull', String(amount));

const offstage = (value: VoteValue) =>
  value === STAR ? 'translateY(-110%)' : `translateX(${value === NAY ? -120 : 120}%) rotate(${value === NAY ? -16 : 16}deg)`;

/** Sends a card flying and brings the next one up. From a button there's no drag to follow through, so the stamp shows for a beat first. */
export function toss(stack: HTMLElement, card: HTMLElement, value: Cast, dx: number, dy: number): void {
  const away = window.innerWidth / 2 + card.offsetWidth;
  stamp(card, value === STAY ? 1 : 0, value === NAY ? 1 : 0, value === STAR ? 1 : 0);
  card.style.transition = `transform .42s cubic-bezier(.35,.4,.5,1) ${dx || dy ? 0 : 90}ms`;
  card.style.transform =
    value === STAR
      ? `translate(${dx}px, ${-window.innerHeight * 1.15}px)`
      : `translate(${value === STAY ? away : -away}px, ${dy * 0.6 + 30}px) rotate(${value === STAY ? 20 : -20}deg)`;
  // Too late to catch it, even before React has caught up.
  card.dataset.leaving = '';
  pullUp(stack, 1);
}

function recall(card: HTMLElement): void {
  stamp(card, 0, 0, 0);
  delete card.dataset.leaving;
  card.style.transition = '';
  card.style.transform = '';
}
