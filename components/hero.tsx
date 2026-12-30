import type { ReactNode } from 'react';
import { photo } from '@/lib/utils';
import { HeartIcon, NayIcon, StarIcon } from './vote-icons';

/** Three photos fanned out like cards, with the top one trying to leave. */
export function Fan({ photos }: { photos: string[] }) {
  const [a, b, c] = photos;
  const cover = (url?: string) => (url ? { backgroundImage: `url("${photo(url, 480)}")` } : undefined);
  return (
    <div className="fan" aria-hidden="true">
      <div style={cover(b)} />
      <div style={cover(c)} />
      <div style={cover(a)}>
        <span className="yes">Stay</span>
        <span className="no">Nay</span>
      </div>
    </div>
  );
}

export function HowToSwipe() {
  return (
    <ul className="flex justify-center gap-[22px] text-sm text-muted-foreground">
      <Move icon={<NayIcon size={20} />}>Left to pass</Move>
      <Move icon={<StarIcon size={21} />} hot>
        Up for your one top pick
      </Move>
      <Move icon={<HeartIcon size={21} />} hot>
        Right to stay
      </Move>
    </ul>
  );
}

function Move({ icon, hot, children }: { icon: ReactNode; hot?: boolean; children: ReactNode }) {
  return (
    <li className="flex w-[82px] flex-col items-center gap-[7px] text-center leading-[1.3]">
      <b className={`grid size-[42px] place-items-center rounded-full bg-muted ${hot ? 'text-brand-ink' : 'text-foreground'}`}>{icon}</b>
      {children}
    </li>
  );
}
