'use client';

import { House } from 'lucide-react';
import { useState } from 'react';
import { embedUrl } from '@/lib/airbnb';
import { cn, photo } from '@/lib/utils';
import type { Facts } from '@/lib/types';

/** "Cabin in Pine Hollow", or whichever half we know. */
export const where = (home: Facts) => [home.kind, home.area].filter(Boolean).join(home.kind && home.area ? ' in ' : '');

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

/** Stands in for the photos of a home we only have a link and a name for. */
export function Embed({ home, className }: { home: Facts; className?: string }) {
  if (!home.listingId) return <Cover width={480} className={className} />;
  return (
    <iframe
      src={embedUrl(home.listingId)}
      title={`${home.title} on Airbnb`}
      loading="lazy"
      referrerPolicy="no-referrer"
      sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox"
      className={cn('border-0 bg-white', className)}
    />
  );
}

/** A listing photo that turns into a plain tile when there isn't one, or it stops loading. */
export function Cover({ url, width, className, eager }: { url?: string | null; width: 240 | 480 | 720 | 960; className?: string; eager?: boolean }) {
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
