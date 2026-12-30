'use client';

import * as Dialog from '@radix-ui/react-dialog';
import { ArrowUpRight, Download, KeyRound, Share } from 'lucide-react';
import { useEffect, useRef, type ReactNode } from 'react';
import { bookingUrl } from '@/lib/airbnb';
import { confetti } from '@/lib/confetti';
import { matchShareText, share, shareRecapCard, tripLink } from '@/lib/share';
import { useBackToClose } from '@/lib/use-back-to-close';
import { photo } from '@/lib/utils';
import { STAR, type Home, type Trip } from '@/lib/types';
import { Cover } from './home-bits';
import { Button, button } from './ui/button';
import { HeartIcon, StarIcon } from './vote-icons';

type Props = {
  home: Home;
  title: string;
  text: string;
  icon: ReactNode;
  next: string;
  trip: Trip;
  settled: boolean;
  demo?: boolean;
  onClose: () => void;
};

function Celebration({ home, title, text, icon, next, trip, settled, demo, onClose }: Props) {
  const box = useRef<HTMLDivElement>(null);
  useBackToClose(onClose);
  useEffect(() => {
    navigator.vibrate?.([18, 60, 26]);
    const timer = setTimeout(confetti, 460);
    return () => clearTimeout(timer);
  }, []);
  const cover = home.photos[0];
  const shareUrl = () => (demo ? `${window.location.origin}/demo` : tripLink(trip));
  return (
    <Dialog.Root open onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Content
          ref={box}
          className="match"
          aria-describedby={undefined}
          tabIndex={-1}
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            box.current?.focus();
          }}
          onKeyDown={(event) => event.key === 'Enter' && event.target === event.currentTarget && onClose()}
        >
          <div className="blur" style={cover ? { backgroundImage: `url("${photo(cover, 720)}")` } : undefined} />
          <div className="pair" aria-hidden="true">
            {cover ? (
              <>
                <Cover url={cover} width={720} eager className="left" />
                <Cover url={cover} width={720} eager className="right" />
              </>
            ) : (
              <>
                <span className="blank left" />
                <span className="blank right" />
              </>
            )}
            <span className="beat">{icon}</span>
          </div>
          <Dialog.Title className="rise mt-[54px] text-[clamp(38px,11vw,54px)] tracking-[-0.04em]" style={{ animationDelay: '.4s' }}>
            {title}
          </Dialog.Title>
          <p className="rise mt-2.5 max-w-[30ch] text-[17px] text-balance text-white/86" style={{ animationDelay: '.48s' }}>
            {text}
          </p>
          <div className="rise mt-7 grid w-full max-w-80 gap-[9px]" style={{ animationDelay: '.56s' }}>
            <Dialog.Close className={button({ variant: 'light' })}>{next}</Dialog.Close>
            <div className="grid grid-cols-2 gap-[9px]">
              <Button variant="glass" size="md" onClick={() => share(matchShareText(home, trip, settled), shareUrl())}>
                <Share size={16} /> Share
              </Button>
              <Button variant="glass" size="md" onClick={() => shareRecapCard(home, trip, settled)}>
                <Download size={16} /> Save card
              </Button>
            </div>
            {home.listingId && !demo && (
              <a className={button({ variant: 'glass' })} href={bookingUrl(home.listingId, trip)} target="_blank" rel="noopener noreferrer">
                Open on Airbnb <ArrowUpRight size={18} />
              </a>
            )}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export function MatchPop({ home, trip, next, demo, onClose }: { home: Home; trip: Trip; next: string; demo?: boolean; onClose: () => void }) {
  const party = trip.members.length;
  const allStars = trip.members.every((member) => home.votes?.[member.id] === STAR);
  const text = allStars
    ? `Top pick for ${party === 2 ? 'both' : `all ${party}`} of you: ${home.title}`
    : `${party === 2 ? "You'd both" : `All ${party} of you would`} stay at ${home.title}.`;
  return (
    <Celebration
      home={home}
      trip={trip}
      settled={false}
      demo={demo}
      title="It's a match"
      text={text}
      icon={allStars ? <StarIcon size={32} /> : <HeartIcon size={32} />}
      next={next}
      onClose={onClose}
    />
  );
}

export function SettledPop({ home, trip, demo, onClose }: { home: Home; trip: Trip; demo?: boolean; onClose: () => void }) {
  const owner = trip.members.find((member) => member.owner);
  const who = owner?.id === trip.me ? 'You' : owner?.name || 'Your host';
  return (
    <Celebration
      home={home}
      trip={trip}
      settled
      demo={demo}
      title="It's settled"
      text={`${who} locked in ${home.title}.`}
      icon={<KeyRound size={30} />}
      next="See the trip"
      onClose={onClose}
    />
  );
}

