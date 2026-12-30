'use client';

import { memo, useEffect, useLayoutEffect, useRef, useState, type PointerEvent, type RefObject } from 'react';
import { cn, photo } from '@/lib/utils';
import { NAY, STAR, STAY, type Home, type VoteValue } from '@/lib/types';
import { Cover, Embed, Rating, Stats, where } from './home-bits';
import { StarIcon } from './vote-icons';

export type Cast = Exclude<VoteValue, 0>;

type Props = {
  home: Home;
  /** 0 is the card you can swipe. 1 and 2 peek out behind it. */
  place: 0 | 1 | 2 | 'gone';
  /** Which photo is showing. */
  index: number;
  /** Whose find it is, or null when you're planning alone. */
  finder: string | null;
  stack: RefObject<HTMLDivElement | null>;
  /** Set when the card is coming back after an undo: where it flew off to. */
  returning: VoteValue | undefined;
  onCast: (home: Home, value: Cast, dx: number, dy: number) => void;
  onFlip: (home: Home, step: 1 | -1) => void;
  onDetails: (home: Home) => void;
  onGrab: (held: boolean) => void;
};

type Grab = {
  id: number;
  target: Element;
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
  /** Cards held near the bottom tip the other way, like a real one would. */
  side: 1 | -1;
};

/**
 * One card. While a finger is on it, everything is written straight to the element's style,
 * so React never renders in the middle of a drag.
 */
export const SwipeCard = memo(function SwipeCard({
  home,
  place,
  index,
  finder,
  stack,
  returning,
  onCast,
  onFlip,
  onDetails,
  onGrab,
}: Props) {
  const card = useRef<HTMLElement>(null);
  const grab = useRef<Grab | null>(null);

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

  const paint = (dx: number, dy: number) => {
    const up = dy < -30 && Math.abs(dx) < 70;
    const ink = (value: number) => String(Math.min(1, Math.max(0, value)));
    stamp(card.current, up ? '0' : ink((dx - 18) / 80), up ? '0' : ink((-dx - 18) / 80), up ? ink((-dy - 30) / 70) : '0');
    stack.current?.style.setProperty('--pull', String(Math.min(1, Math.hypot(dx, dy) / 150)));
  };

  const letGo = () => {
    grab.current = null;
    delete stack.current?.dataset.dragging;
    onGrab(false);
  };

  const down = (event: PointerEvent<HTMLElement>) => {
    if (place !== 0 || grab.current || event.button) return;
    const box = event.currentTarget.getBoundingClientRect();
    grab.current = {
      id: event.pointerId,
      target: event.target as Element,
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
      side: event.clientY > box.top + box.height * 0.62 ? -1 : 1,
    };
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // Test tools send pointers the browser doesn't know about.
    }
  };

  const move = (event: PointerEvent<HTMLElement>) => {
    const now = grab.current;
    if (!now || now.id !== event.pointerId) return;
    now.dx = event.clientX - now.x0;
    now.dy = event.clientY - now.y0;
    if (!now.moved) {
      if (Math.hypot(now.dx, now.dy) < 7) return;
      now.moved = true;
      if (stack.current) stack.current.dataset.dragging = '';
      onGrab(true);
    }
    const elapsed = Math.max(1, event.timeStamp - now.at);
    now.vx = 0.7 * now.vx + (0.3 * (event.clientX - now.x)) / elapsed;
    now.vy = 0.7 * now.vy + (0.3 * (event.clientY - now.y)) / elapsed;
    now.x = event.clientX;
    now.y = event.clientY;
    now.at = event.timeStamp;
    const y = now.dy > 0 ? now.dy * 0.35 : now.dy * 0.85;
    event.currentTarget.style.transform = `translate(${now.dx}px, ${y}px) rotate(${(now.side * now.dx) / 22}deg)`;
    paint(now.dx, now.dy);
  };

  const up = (event: PointerEvent<HTMLElement>) => {
    const now = grab.current;
    if (!now || now.id !== event.pointerId) return;
    const { dx, dy, vx, vy, moved, target } = now;
    letGo();
    const cancelled = event.type === 'pointercancel';
    if (!moved) {
      if (cancelled) return;
      if (target.closest('.swipe-body')) return onDetails(home);
      const box = event.currentTarget.getBoundingClientRect();
      const inPhoto = window.innerWidth >= 900 ? box.width * 0.64 : box.width;
      return onFlip(home, event.clientX - box.left > inPhoto * 0.36 ? 1 : -1);
    }
    const far = Math.min(120, event.currentTarget.offsetWidth * 0.28);
    const flungUp = (dy < -95 && Math.abs(dx) < 75) || (vy < -0.7 && dy < -45 && Math.abs(dx) < 60);
    const flungAside = Math.abs(dx) > far || (Math.abs(vx) > 0.55 && Math.abs(dx) > 34 && vx * dx > 0);
    if (!cancelled && flungUp) return onCast(home, STAR, dx, dy);
    if (!cancelled && flungAside) return onCast(home, dx > 0 ? STAY : NAY, dx, dy);
    event.currentTarget.style.transform = '';
    paint(0, 0);
  };

  const photos = home.photos;
  return (
    <article
      ref={card}
      data-home={home.id}
      aria-label={home.title}
      inert={place !== 0}
      className={cn('swipe', place === 'gone' ? 'gone' : `at-${place}`)}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
    >
      <div className="swipe-photo" data-empty={photos.length ? undefined : ''}>
        {photos.length ? <Slide urls={photos} index={index} /> : <Embed home={home} className="pointer-events-none absolute inset-x-0 top-1/2 h-[400px] max-h-full w-full -translate-y-1/2" />}
        {photos.length > 1 && (
          <div className="absolute inset-x-3.5 top-2.5 z-1 flex gap-1" aria-hidden="true">
            {photos.map((url, i) => (
              <i key={url} className={cn('h-[3px] flex-1 rounded-sm', i <= index ? 'bg-white' : 'bg-white/45')} />
            ))}
          </div>
        )}
        {finder && (
          <span className="absolute bottom-3 left-3 z-1 max-w-[70%] truncate rounded-lg bg-black/64 px-2.5 py-1 text-[13px] text-white">
            {finder}
          </span>
        )}
      </div>
      <div className="swipe-body">
        <div className="flex items-baseline gap-2.5 min-[900px]:flex-col min-[900px]:gap-1.5">
          <h2 className="line-clamp-2 min-w-0 flex-1 text-xl min-[900px]:line-clamp-3 min-[900px]:text-[27px]">{home.title}</h2>
          <Rating home={home} />
        </div>
        {where(home) && <p className="mt-0.5 text-sm text-muted-foreground min-[900px]:mt-1.5 min-[900px]:text-[15px]">{where(home)}</p>}
        {home.note && (
          <p className="mt-2 line-clamp-2 text-[15px] leading-snug font-medium">
            {home.addedByName ? `${home.addedByName}: ` : ''}
            {home.note}
          </p>
        )}
        {home.blurb && (
          <p
            className={cn(
              'tall mt-2 text-[15px] leading-[1.38] text-pretty min-[900px]:mt-4 min-[900px]:line-clamp-6',
              home.note ? 'line-clamp-1' : 'line-clamp-2',
            )}
          >
            {home.blurb}
          </p>
        )}
        <Stats home={home} className="mt-[11px] pt-2.5 min-[900px]:mt-[22px] min-[900px]:pt-[18px]" />
      </div>
      <span className="stamp yes">Stay</span>
      <span className="stamp no">Nay</span>
      <span className="stamp star">
        <StarIcon size={26} />
        Top pick
      </span>
    </article>
  );
});

/** Keeps the old photo up until the next one has loaded, and loads one ahead. */
function Slide({ urls, index }: { urls: string[]; index: number }) {
  const [shown, setShown] = useState(index);
  useEffect(() => {
    let current = true;
    const fetchPhoto = (i: number) => {
      const url = urls[i];
      if (!url) return null;
      const image = new Image();
      image.referrerPolicy = 'no-referrer';
      image.src = photo(url, 960);
      return image;
    };
    const wanted = fetchPhoto(index);
    // Show it either way. A broken photo should look skipped, not stuck.
    const show = () => current && setShown(index);
    if (!wanted || wanted.complete) show();
    else wanted.onload = wanted.onerror = show;
    if (index > 0) fetchPhoto(index + 1);
    return () => {
      current = false;
    };
  }, [urls, index]);
  return <Cover key={urls[shown]} url={urls[shown]} width={960} eager className="absolute inset-0 size-full" />;
}

const stamp = (card: HTMLElement | null, yes: string, no: string, star: string) => {
  const [a, b, c] = card?.querySelectorAll<HTMLElement>('.stamp') ?? [];
  if (a && b && c) [a.style.opacity, b.style.opacity, c.style.opacity] = [yes, no, star];
};

const offstage = (value: VoteValue) =>
  value === STAR ? 'translateY(-110%)' : `translateX(${value === NAY ? -120 : 120}%) rotate(${value === NAY ? -16 : 16}deg)`;

/** Sends a card flying. From a button there's no drag to follow through, so the stamp shows for a beat first. */
export function toss(card: HTMLElement, value: Cast, dx: number, dy: number): void {
  stamp(card, value === STAY ? '1' : '0', value === NAY ? '1' : '0', value === STAR ? '1' : '0');
  const away = window.innerWidth / 2 + card.offsetWidth;
  const to =
    value === STAR
      ? `translate(${dx}px, ${-window.innerHeight * 1.15}px)`
      : `translate(${value === STAY ? away : -away}px, ${dy * 0.6 + 30}px) rotate(${value === STAY ? 20 : -20}deg)`;
  const fly = () => {
    card.style.transition = 'transform .42s cubic-bezier(.35,.4,.5,1)';
    card.style.transform = to;
  };
  if (dx || dy) requestAnimationFrame(fly);
  else setTimeout(fly, 90);
}

/** Brings back a card that was still on its way out. */
export function recall(card: HTMLElement): void {
  stamp(card, '0', '0', '0');
  card.style.transition = '';
  card.style.transform = '';
}
