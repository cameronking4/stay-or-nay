'use client';

import { Bookmark, Copy, Download } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { bookmarklet } from '@/lib/bookmarklet';
import { copy } from '@/lib/share';
import { toast } from '@/lib/toast';
import { cn } from '@/lib/utils';
import { Logo } from './logo';
import { ThemeToggle } from './theme';
import { Button, button } from './ui/button';

type Device = 'iphone' | 'android' | 'computer';
const DEVICES: [Device, string][] = [
  ['iphone', 'iPhone'],
  ['android', 'Android'],
  ['computer', 'Computer'],
];

/** Chrome's own "install this app" prompt, which it hands us to show when we like. */
type InstallEvent = Event & { prompt: () => Promise<{ outcome: string }> };

/** How to get from Airbnb to here without copying links around. Starts on the device you're holding. */
export function SetupGuide({ shortcutUrl }: { shortcutUrl: string | null }) {
  const [device, setDevice] = useState<Device>('iphone');
  const [origin, setOrigin] = useState('');
  useEffect(() => {
    const agent = navigator.userAgent;
    setDevice(/Android/i.test(agent) ? 'android' : /iPhone|iPad/i.test(agent) || (/Mac/.test(agent) && navigator.maxTouchPoints > 1) ? 'iphone' : 'computer');
    setOrigin(window.location.origin);
  }, []);

  const host = origin.replace(/^https?:\/\//, '') || 'stay-or-nay.vercel.app';

  return (
    <div className="mx-auto min-h-dvh max-w-[600px] px-4 pt-[env(safe-area-inset-top)] pb-[calc(32px+env(safe-area-inset-bottom))]">
      <header className="-mr-2 flex h-[52px] items-center">
        <Link href="/" className="flex flex-1 items-center gap-2 text-base font-semibold tracking-[-0.015em]">
          <Logo /> Stay or Nay
        </Link>
        <ThemeToggle />
      </header>
      <main className="pt-3">
        <h1 className="text-[30px] tracking-[-0.035em] text-balance">Share straight from Airbnb</h1>
        <p className="mt-2 text-muted-foreground">Set this up once and any home is two taps from your list.</p>

        <section aria-labelledby="swap-heading" className="mt-6 rounded-2xl border bg-card p-4">
          <p className="text-xs font-semibold tracking-wide text-brand-ink uppercase">Works on every device, zero setup</p>
          <h2 id="swap-heading" className="mt-1 text-lg font-semibold tracking-[-0.015em]">
            Swap airbnb.com for our address
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            On any Airbnb listing, change the start of the URL in your browser and press enter. The listing and its dates come straight over.
          </p>
          <div className="mt-3 flex items-center gap-2">
            <p className="min-w-0 flex-1 rounded-xl bg-muted px-3 py-2.5 text-sm wrap-anywhere">
              <s className="text-faint">airbnb.com</s> <b className="text-foreground">{host}</b>/rooms/12345678
            </p>
            <Button size="sm" aria-label="Copy our address" onClick={() => copy(host, 'Address copied')}>
              <Copy size={16} />
            </Button>
          </div>
        </section>

        <h2 className="mt-8 text-base font-semibold">Or send from your share sheet or browser</h2>
        <nav aria-label="Your device" className="mt-3 inline-flex rounded-full bg-muted p-[3px]">
          {DEVICES.map(([id, label]) => (
            <button
              key={id}
              type="button"
              aria-current={device === id ? 'true' : undefined}
              onClick={() => setDevice(id)}
              className={cn(
                'h-[34px] rounded-full px-4 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground',
                device === id && 'bg-background text-foreground shadow-[0_1px_3px_rgb(0_0_0/0.12)] dark:bg-border',
              )}
            >
              {label}
            </button>
          ))}
        </nav>
        <div className="mt-7">
          {device === 'iphone' && <IPhone origin={origin} shortcutUrl={shortcutUrl} />}
          {device === 'android' && <Android />}
          {device === 'computer' && <Computer origin={origin} />}
        </div>
      </main>
    </div>
  );
}

function IPhone({ origin, shortcutUrl }: { origin: string; shortcutUrl: string | null }) {
  const address = `${origin}/add?text=`;
  return (
    <>
      <Block title="Works right now">
        <Steps>
          <li>In the Airbnb app, open a home and tap share, then Copy link.</li>
          <li>Come back here and tap Paste. That's it.</li>
        </Steps>
      </Block>
      <Block title="Put it in your share sheet">
        <p className="text-muted-foreground">
          iPhones don't let websites into the share sheet, but a shortcut can do it for us. It takes about a minute, once.
        </p>
        {shortcutUrl ? (
          <>
            <a href={shortcutUrl} className={cn(button({ variant: 'primary' }), 'mt-4')}>
              Get the shortcut
            </a>
            <p className="mt-3 text-muted-foreground">Then in Airbnb, tap share, More, and pick Stay or Nay.</p>
          </>
        ) : (
          <Steps className="mt-4">
            <li>
              Open the Shortcuts app, tap <b>+</b>, and name it Stay or Nay.
            </li>
            <li>
              Open its details with the <b>i</b> button and turn on <b>Show in Share Sheet</b>.
            </li>
            <li>
              Add the action <b>Open URLs</b>. In its box, paste this address:
              <span className="mt-2 flex items-center gap-2">
                <code className="min-w-0 flex-1 truncate rounded-xl bg-muted px-3 py-2.5 font-sans text-sm">{address}</code>
                <Button size="sm" aria-label="Copy the address" onClick={() => copy(address)}>
                  <Copy size={16} />
                </Button>
              </span>
            </li>
            <li>
              Right after it, in the same box, insert the variable <b>Shortcut Input</b>. Tap done.
            </li>
            <li>In Airbnb, tap share, More, and pick Stay or Nay.</li>
          </Steps>
        )}
      </Block>
    </>
  );
}

function Android() {
  const [install, setInstall] = useState<InstallEvent | null>(null);
  const [installed, setInstalled] = useState(false);
  useEffect(() => {
    setInstalled(matchMedia('(display-mode: standalone)').matches);
    const offer = (event: Event) => {
      event.preventDefault();
      setInstall(event as InstallEvent);
    };
    const done = () => setInstalled(true);
    window.addEventListener('beforeinstallprompt', offer);
    window.addEventListener('appinstalled', done);
    return () => {
      window.removeEventListener('beforeinstallprompt', offer);
      window.removeEventListener('appinstalled', done);
    };
  }, []);

  return (
    <Block title="Add the app, then share to it">
      <Steps>
        <li>
          {installed ? (
            "The app is on your phone. You're set."
          ) : install ? (
            <>
              Put Stay or Nay on your home screen.
              <Button variant="primary" size="md" className="mt-2.5 flex" onClick={() => install.prompt()}>
                <Download size={17} /> Install
              </Button>
            </>
          ) : (
            <>
              In Chrome, open the menu and tap <b>Add to Home screen</b>, then <b>Install</b>.
            </>
          )}
        </li>
        <li>In the Airbnb app, open a home and tap share, then More.</li>
        <li>Pick Stay or Nay and choose a trip.</li>
      </Steps>
      <p className="mt-4 text-muted-foreground">In a hurry? Copy the link in Airbnb and tap Paste here. That always works.</p>
    </Block>
  );
}

function Computer({ origin }: { origin: string }) {
  const link = useRef<HTMLAnchorElement>(null);
  // React won't render javascript: links, for good reason. This one is ours, so it's set by hand.
  useEffect(() => {
    if (origin) link.current?.setAttribute('href', bookmarklet(origin));
  }, [origin]);
  return (
    <Block title="A button in your bookmarks bar">
      <Steps>
        <li>
          Drag this to your bookmarks bar.
          <a
            ref={link}
            draggable
            onClick={(event) => {
              event.preventDefault();
              toast('Drag it up to your bookmarks bar');
            }}
            className={cn(button({ variant: 'primary', size: 'md' }), 'mt-2.5 flex w-fit cursor-grab')}
          >
            <Bookmark size={17} /> Add to Stay or Nay
          </a>
        </li>
        <li>On Airbnb, open a home and click it.</li>
        <li>Click it on a wishlist or a search instead, and every home on the page comes along, up to 20.</li>
      </Steps>
    </Block>
  );
}

function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mb-9">
      <h2 className="mb-3 text-xl">{title}</h2>
      {children}
    </section>
  );
}

function Steps({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <ol
      className={cn(
        'grid gap-3.5 [counter-reset:step] *:relative *:pl-10 *:before:absolute *:before:top-0 *:before:left-0 *:before:grid *:before:size-[26px] *:before:place-items-center *:before:rounded-full *:before:bg-muted *:before:text-[13px] *:before:font-semibold *:before:content-[counter(step)] *:before:[counter-increment:step]',
        className,
      )}
    >
      {children}
    </ol>
  );
}
