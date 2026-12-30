'use client';

import { memo, useEffect, useId, useMemo, useRef, useState, type CSSProperties, type RefObject } from 'react';
import { offset, pickLabels, type View } from '@/lib/map-labels';
import { place } from '@/lib/place';
import { isYes } from '@/lib/rank';
import type { AreaMap as Drawing, Home, HomeArea } from '@/lib/types';
import { cn } from '@/lib/utils';
import { Cover } from './home-bits';

type Props = {
  home: Home;
  /** Undefined while it loads, null when there isn't one. */
  area: HomeArea | null | undefined;
  /** Every home in the trip, so you can see what's close to what. */
  homes: Home[];
  /** Enough room for faces on the pins, and to say where the map is from. */
  big?: boolean;
  className?: string;
};

/** The map around a home, with its pin in the middle. How far in it is comes from `--zoom` in the stylesheet. */
export function AreaMap({ home, area, homes, big, className }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const view = useView(box);
  const map = area?.map;
  const pins = useMemo(() => (map ? pinsAround(home, homes, map.scale) : []), [home, homes, map]);
  const names = useMemo(() => {
    if (!map || !view) return [];
    // The big text next to the map already says this one.
    const labels = map.labels.filter((label) => label.text !== area.neighborhood);
    const corner = view.height / 2;
    return pickLabels(labels, view, pins, [
      [view.width / 2 - 44, -corner, view.width / 2, 44 - corner],
      [-view.width / 2, corner - 24, 190 - view.width / 2, corner],
    ]);
  }, [map, view, pins, area?.neighborhood]);

  return (
    <div ref={box} className={cn('map', className)} data-big={big ? '' : undefined}>
      <div className="map-world" role="img" aria-label={`Map of ${place({ ...home, neighborhood: home.neighborhood ?? area?.neighborhood ?? null }) || home.title}`}>
        {map && <Ink map={map} />}
        {map && (
          <svg className="map-names" aria-hidden="true">
            {names.map(({ text, x, y, kind }) => (
              <text key={text} data-kind={kind} style={{ '--x': x, '--y': y } as CSSProperties}>
                {text}
              </text>
            ))}
          </svg>
        )}
        <span className="map-patch" />
        {pins.map(({ home: other, x, y }) => (
          <span key={other.id} className="map-home" data-yes={isYes(other.myVote) ? '' : undefined} style={{ '--x': x, '--y': y } as CSSProperties}>
            {big && <Cover url={other.photos[0]} width={240} className="size-full rounded-full" />}
          </span>
        ))}
        <span className="map-pin" />
      </div>
      {map && big && <Credit />}
    </div>
  );
}

const Ink = memo(function Ink({ map }: { map: Drawing }) {
  const fade = useId();
  return (
    <svg className="map-ink" aria-hidden="true">
      <defs>
        {/* Small streets thin out away from the pin. */}
        <radialGradient id={fade} gradientUnits="userSpaceOnUse" cx="0" cy="0" r="600">
          <stop offset="0.5" stopColor="var(--map-street)" />
          <stop offset="1" stopColor="var(--map-street)" stopOpacity="0" />
        </radialGradient>
      </defs>
      <path d={map.green} fill="var(--map-green)" />
      <path d={map.sand} fill="var(--map-sand)" />
      <path d={map.water} fill="var(--map-water)" />
      <g fill="none" strokeLinejoin="round">
        <path d={map.runway} stroke="var(--map-road)" strokeWidth="18" />
        <path d={map.street} stroke={`url(#${fade})`} strokeWidth="4" />
        <path d={map.road} stroke="var(--map-road)" strokeWidth="7" />
        <path d={map.highway} stroke="var(--map-casing)" strokeWidth="15" />
        <path d={map.highway} stroke="var(--map-highway)" strokeWidth="9.5" />
      </g>
    </svg>
  );
});

/** The people who made the data ask for this. A map too small to read leaves it to the big one. */
const Credit = () => (
  <a
    className="map-credit"
    href="https://www.openstreetmap.org/copyright"
    target="_blank"
    rel="noopener noreferrer"
    onClick={(event) => event.stopPropagation()}
  >
    © OpenMapTiles © OpenStreetMap
  </a>
);

function pinsAround(home: Home, homes: Home[], scale: number) {
  return homes.flatMap((other) => {
    if (other.id === home.id || home.lat == null || home.lng == null || other.lat == null || other.lng == null) return [];
    const { x, y } = offset({ lat: home.lat, lng: home.lng }, { lat: other.lat, lng: other.lng }, scale);
    return Math.abs(x) < 620 && Math.abs(y) < 420 ? [{ home: other, x, y }] : [];
  });
}

/** How big the map is and how far in, once it has stopped changing. */
function useView(box: RefObject<HTMLDivElement | null>): View | null {
  const [view, setView] = useState<View | null>(null);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const read = () => setView({ width: el.clientWidth, height: el.clientHeight, zoom: Number(getComputedStyle(el).getPropertyValue('--zoom')) || 1 });
    const watch = new ResizeObserver(() => {
      clearTimeout(timer);
      timer = setTimeout(read, 90);
    });
    watch.observe(el);
    return () => {
      clearTimeout(timer);
      watch.disconnect();
    };
  }, [box]);
  return view;
}
