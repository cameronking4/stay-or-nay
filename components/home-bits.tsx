'use client';

import { House } from 'lucide-react';
import { useState } from 'react';
import { embedUrl } from '@/lib/airbnb';
import { cn, photo, photoSet } from '@/lib/utils';
import type { Facts } from '@/lib/types';

/** "2 bedrooms, 3 beds, 1.5 baths, sleeps 6" */
export function sizes(home: Facts): string {
  const plural = (n: number | null, word: string) => (n === null ? null : `${n} ${word}${n === 1 ? '' : 's'}`);
  return [
    home.bedrooms === 0 ? 'Studio' : plural(home.bedrooms, 'bedroom'),
    plural(home.beds, 'bed'),
    plural(home.baths, 'bath'),
    home.sleeps ? `sleeps ${home.sleeps}` : null,
  ]
    .filter(Boolean)
    .join(', ');
}

/** 5 reads better as 5.0 next to a 4.95. */
export const stars = (rating: number) => (Number.isInteger(rating) ? rating.toFixed(1) : String(rating));

export function Rating({ home, className }: { home: Facts; className?: string }) {
  if (!home.rating) return null;
  return (
    <span className={cn('shrink-0 text-sm text-muted-foreground tabular-nums', className)}>
      <b className="font-semibold text-foreground">★ {stars(home.rating)}</b>
      {home.reviews ? ` (${home.reviews.toLocaleString('en-US')})` : ''}
    </span>
  );
}

/** The numbers people compare. Leaves out the ones Airbnb didn't give us. */
export function Stats({ home, className }: { home: Facts; className?: string }) {
  const all: [string | number | null, string][] = [
    home.bedrooms === 0 ? ['Studio', 'Layout'] : [home.bedrooms, home.bedrooms === 1 ? 'Bedroom' : 'Bedrooms'],
    [home.beds, home.beds === 1 ? 'Bed' : 'Beds'],
    [home.baths, home.baths === 1 ? 'Bath' : 'Baths'],
    [home.sleeps, 'Sleeps'],
  ];
  const known = all.filter(([value]) => value !== null);
  if (!known.length) return null;
  return (
    <dl className={cn('grid grid-cols-4 border-t', className)}>
      {known.map(([value, label]) => (
        <div key={label} className="flex flex-col-reverse justify-end">
          <dt className="text-[13px] text-muted-foreground">{label}</dt>
          <dd className="text-[19px] leading-tight font-semibold tracking-[-0.02em] tabular-nums">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** The same numbers for the card: two by two on a phone, in a row on a laptop. */
export function Sizes({ home }: { home: Facts }) {
  const known: [string | number, string][] = [];
  if (home.bedrooms === 0) known.push(['Studio', '']);
  else if (home.bedrooms) known.push([home.bedrooms, home.bedrooms === 1 ? 'bedroom' : 'bedrooms']);
  if (home.beds) known.push([home.beds, home.beds === 1 ? 'bed' : 'beds']);
  if (home.baths) known.push([home.baths, home.baths === 1 ? 'bath' : 'baths']);
  if (home.sleeps) known.push([home.sleeps, home.sleeps === 1 ? 'guest' : 'guests']);
  if (!known.length) return null;
  return (
    <ul className="sizes">
      {known.map(([value, label]) => (
        <li key={label}>
          <b>{value}</b> {label}
        </li>
      ))}
    </ul>
  );
}

/** Airbnb's own card. Stands in for the photos of a home we only have a link and a name for. */
export function Embed({ home, className }: { home: Facts; className?: string }) {
  if (!home.listingId) return <Cover width={480} className="absolute inset-0 size-full" />;
  return (
    <div className={cn('embed', className)}>
      <iframe
        src={embedUrl(home.listingId)}
        title={`${home.title} on Airbnb`}
        loading="lazy"
        referrerPolicy="no-referrer"
        sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox"
      />
    </div>
  );
}

type CoverProps = {
  url?: string | null;
  width: 240 | 480 | 720 | 960;
  className?: string;
  eager?: boolean;
  /** For the big photo on a card: how wide it's drawn, so sharp screens can ask for more. */
  sizes?: string;
};

/** A listing photo that turns into a plain tile when there isn't one, or it stops loading. */
export function Cover({ url, width, className, eager, sizes }: CoverProps) {
  const [broken, setBroken] = useState<string | null>(null);
  if (!url || broken === url) {
    return (
      <span className={cn('grid place-items-center bg-muted text-faint', className)}>
        <House size={22} />
      </span>
    );
  }
  return (
    <img
      src={photo(url, width)}
      srcSet={sizes ? photoSet(url) : undefined}
      sizes={sizes}
      alt=""
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      referrerPolicy="no-referrer"
      draggable={false}
      onError={() => setBroken(url)}
      className={cn('bg-muted object-cover', className)}
    />
  );
}
