'use client';

import { ChevronLeft, ChevronRight, Maximize2 } from 'lucide-react';
import { memo, useEffect, useState, type MouseEvent } from 'react';
import { eatLine, placeOf } from '@/lib/place';
import type { Home, HomeArea } from '@/lib/types';
import { useRoomy } from '@/lib/use-roomy';
import { cn, photo, photoSet } from '@/lib/utils';
import { AreaMap } from './area-map';
import { initial } from './avatar';
import { Cover, Embed, Rating, Sizes } from './home-bits';

type Props = {
  home: Home;
  homes: Home[];
  area: HomeArea | null | undefined;
  hasMap: boolean;
  /** The map is the big one now. */
  swapped: boolean;
  index: number;
  me: string | null;
  onFlip: (home: Home, to: number) => void;
  onMap: (home: Home, open: boolean) => void;
  onDetails: (home: Home) => void;
};

/** How wide the big photo is drawn. Tall tiles crop the sides off, so on a phone it's wider than the screen. */
const SIZES = '(min-width: 900px) 760px, 160vw';

/** Hosts like "Venice Cottage | Spa Bath". When that takes two lines, the bar should end the first and not start the second. */
const DIVIDER = / ([|•·–—-]) /g;

/** What's on a card: the photo, the map, and what you'd want to know. */
export const CardFace = memo(function CardFace({ home, homes, area, hasMap, swapped, index, me, onFlip, onMap, onDetails }: Props) {
  const roomy = useRoomy();
  const { photos } = home;
  const total = photos.length;
  const flip = (step: number) => onFlip(home, (index + step + total) % total);
  const tapPhoto = (event: MouseEvent<HTMLElement>) => {
    if (swapped) return onMap(home, false);
    if (total < 2) return;
    const box = event.currentTarget.getBoundingClientRect();
    if (event.clientX - box.left > box.width * 0.36) flip(1);
    else if (index > 0) flip(-1);
  };
  const showPhoto = (i: number) => {
    onFlip(home, i);
    if (swapped) onMap(home, false);
  };

  const { name, town } = placeOf(home, area);
  // Everything here is a home. Only say so when it's something else, like a cabin.
  const under = [town, home.kind === 'Home' ? null : home.kind].filter(Boolean).join(' · ');
  const eat = home.eat ?? area?.eat;
  const more = Array.from({ length: Math.min(3, total - 1) }, (_, i) => (index + 1 + i) % total);
  const finder = me === null ? null : home.addedByName || 'Someone';
  const found = home.addedBy === me ? 'Your find' : `${finder}'s find`;

  return (
    <>
      <div className={cn('tile shots', swapped ? 'small' : 'big')} data-empty={total ? undefined : ''} onClick={tapPhoto}>
        {total ? <Photo url={photos[index] ?? photos[0]!} /> : <Embed home={home} />}
        {total > 1 && (
          <div className="bars" aria-hidden="true">
            {photos.map((url, i) => (
              <i key={url} data-on={i === index ? '' : undefined} />
            ))}
          </div>
        )}
        {(home.note || finder) && (
          <p className="say">
            {finder && <b aria-hidden="true">{initial(finder)}</b>}
            <span className="line-clamp-2">
              {home.note && finder && <span className="sr-only">{found}: </span>}
              {home.note ?? found}
            </span>
          </p>
        )}
        {total > 1 && (
          <>
            <button type="button" className="arrow left-3" aria-label="Previous photo" onClick={stopped(() => flip(-1))}>
              <ChevronLeft size={20} />
            </button>
            <button type="button" className="arrow right-3" aria-label="Next photo" onClick={stopped(() => flip(1))}>
              <ChevronRight size={20} />
            </button>
          </>
        )}
      </div>

      {hasMap && (
        <div className={cn('tile', swapped ? 'big' : 'small')} onClick={() => onMap(home, !swapped)}>
          <AreaMap home={home} area={area} homes={homes} big={swapped} />
        </div>
      )}
      {hasMap && (
        <button type="button" className="grow" aria-label={swapped ? 'Bigger photo' : 'Bigger map'} onClick={() => onMap(home, !swapped)}>
          <Maximize2 size={14} strokeWidth={2.4} />
        </button>
      )}

      {more.length > 0 && (
        <div className="more" aria-hidden="true">
          {more.map((i, slot) => (
            <div key={slot} className="tile" onClick={() => showPhoto(i)}>
              {roomy && <Photo url={photos[i]!} small />}
            </div>
          ))}
        </div>
      )}

      <div className="swipe-body" onClick={() => onDetails(home)}>
        {name && (
          <div>
            <p className="place" data-long={name.length > 14 ? '' : undefined}>
              {name}
            </p>
            {under && <p className="town">{under}</p>}
            {eat != null && <p className="eat">{eatLine(eat)}</p>}
          </div>
        )}
        <div className="about">
          <h2>{home.title.replace(DIVIDER, '\u00a0$1 ')}</h2>
          <Rating home={home} />
          {home.blurb && <p className="blurb">{home.blurb}</p>}
          <Sizes home={home} />
        </div>
      </div>
    </>
  );
});

const stopped = (work: () => void) => (event: MouseEvent) => {
  event.stopPropagation();
  work();
};

/** Keeps the old photo up until the next one has loaded, then fades across. */
function Photo({ url, small }: { url: string; small?: boolean }) {
  const [layers, setLayers] = useState([url]);
  useEffect(() => {
    let current = true;
    const wanted = fetchPhoto(url, small);
    // Show it either way. A broken photo should look skipped, not stuck.
    const show = () => current && setLayers((now) => (now.at(-1) === url ? now : [now.at(-1)!, url]));
    if (wanted.complete) show();
    else wanted.onload = wanted.onerror = show;
    return () => {
      current = false;
    };
  }, [url, small]);
  return layers.map((layer, i) => (
    <Cover key={layer} url={layer} width={small ? 480 : 960} sizes={small ? undefined : SIZES} eager className={cn('absolute inset-0 size-full', i > 0 && 'arrive')} />
  ));
}

/** Gets a photo ready before it's needed. */
export function fetchPhoto(url: string, small?: boolean): HTMLImageElement {
  const image = new Image();
  image.referrerPolicy = 'no-referrer';
  if (!small) {
    image.sizes = SIZES;
    image.srcset = photoSet(url) ?? '';
  }
  image.src = photo(url, small ? 480 : 960);
  return image;
}
