'use client';

import { ChevronRight, LoaderCircle, Plus } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { findLinks, withContext } from '@/lib/airbnb';
import { ApiError, call, problem } from '@/lib/api';
import { formatStay } from '@/lib/dates';
import { handOff, type Incoming } from '@/lib/local';
import { where } from '@/lib/place';
import { toast } from '@/lib/toast';
import type { Facts, TripSummary } from '@/lib/types';
import { count } from '@/lib/utils';
import { AddBox } from './add-box';
import { Cover, Rating, sizes } from './home-bits';
import { Logo } from './logo';
import { Button } from './ui/button';

type Preview = { state: 'loading' } | { state: 'ready'; home: Facts } | { state: 'none'; message: string };

/**
 * Where a share from Airbnb lands. It asks one thing: which trip? You can answer before the
 * preview has loaded, because the trip page finishes the job.
 */
export function AddScreen({ trips }: { trips: TripSummary[] }) {
  const router = useRouter();
  const [incoming, setIncoming] = useState<Incoming | null | undefined>(undefined);
  const [preview, setPreview] = useState<Preview>({ state: 'loading' });
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    // The bookmarklet reuses this tab, and only the part after the # changes.
    const read = () => {
      setPreview({ state: 'loading' });
      setIncoming(readAddress());
    };
    read();
    window.addEventListener('hashchange', read);
    return () => window.removeEventListener('hashchange', read);
  }, []);

  const links = incoming ? findLinks(incoming.text) : [];
  const single = links.length === 1;

  useEffect(() => {
    if (!incoming || !single) return;
    let current = true;
    const text = withContext(incoming.text, findLinks(incoming.text)[0] ?? '');
    call<{ facts: Facts }>('POST', '/api/preview', { ...incoming, text }, 35)
      .then(({ facts }) => current && setPreview({ state: 'ready', home: facts }))
      .catch((error) => current && setPreview({ state: 'none', message: messageFor(error) }));
    return () => {
      current = false;
    };
  }, [incoming, single]);

  const choose = async (tripId: string | null) => {
    if (!incoming || busy) return;
    setBusy(tripId ?? 'new');
    try {
      const id = tripId ?? (await call<{ id: string }>('POST', '/api/trips', { text: incoming.text })).id;
      handOff(id, [incoming]);
      router.replace(`/t/${id}`);
    } catch (error) {
      toast(problem(error));
      setBusy(null);
    }
  };

  return (
    <div className="mx-auto flex min-h-dvh max-w-[480px] flex-col px-4 pt-[env(safe-area-inset-top)] pb-[calc(20px+env(safe-area-inset-bottom))]">
      <header className="flex h-[52px] shrink-0 items-center">
        <Link href="/" className="flex items-center gap-2 text-base font-semibold tracking-[-0.015em]">
          <Logo /> Stay or Nay
        </Link>
      </header>
      {incoming === undefined ? null : !incoming || !links.length ? (
        <main className="flex flex-1 flex-col justify-center text-center">
          <h1 className="text-[30px] tracking-[-0.035em]">Add a home</h1>
          <p className="mt-2.5 mb-6 text-muted-foreground">There was no Airbnb link in that share. Paste one here instead.</p>
          <AddBox onLinks={(text) => setIncoming({ text })} />
        </main>
      ) : (
        <main className="pt-2">
          {single ? <PreviewCard preview={preview} /> : <h1 className="text-[30px] tracking-[-0.035em]">{count(links.length, 'home')} to add</h1>}
          {!trips.length && (
            <Button variant="primary" className="mt-4 w-full" disabled={busy !== null} onClick={() => choose(null)}>
              {busy ? <LoaderCircle size={18} className="animate-spin" /> : <Plus size={18} />} Start a trip with {single ? 'it' : 'them'}
            </Button>
          )}
          {trips.length > 0 && <h2 className="mt-6 mb-1 text-[17px]">Which trip?</h2>}
          <ul className="divide-y" hidden={!trips.length}>
            {trips.map((trip) => (
              <li key={trip.id}>
                <Choice busy={busy === trip.id} disabled={busy !== null} onClick={() => choose(trip.id)}>
                  <Cover url={trip.photo} width={240} className="h-[52px] w-[68px] shrink-0 rounded-[11px]" />
                  <span className="min-w-0 flex-1">
                    <b className="block truncate font-semibold">{trip.title}</b>
                    <span className="block truncate text-[13px] text-muted-foreground">
                      {[formatStay(trip.checkIn, trip.checkOut), count(trip.homes, 'home')].filter(Boolean).join(' · ')}
                    </span>
                  </span>
                </Choice>
              </li>
            ))}
            <li>
              <Choice busy={busy === 'new'} disabled={busy !== null} onClick={() => choose(null)}>
                <span className="grid h-[52px] w-[68px] shrink-0 place-items-center rounded-[11px] bg-muted">
                  <Plus size={20} />
                </span>
                <span className="flex-1 font-semibold">New trip</span>
              </Choice>
            </li>
          </ul>
        </main>
      )}
    </div>
  );
}

/**
 * The bookmarklet puts what it read after the #. Phones put the link in the query, sometimes
 * without escaping it, so the whole query is searched instead of one field.
 */
function readAddress(): Incoming | null {
  const { hash, search } = window.location;
  if (hash.length > 1) {
    try {
      const sent = JSON.parse(decodeURIComponent(hash.slice(1))) as Incoming;
      if (typeof sent.text === 'string' && findLinks(sent.text).length) return { text: sent.text, page: sent.page };
    } catch {
      // Fall through to the query.
    }
  }
  const query = new URLSearchParams(search);
  const spoken = ['title', 'text', 'url'].map((name) => query.get(name)).filter(Boolean).join('\n');
  let raw = search.slice(1);
  try {
    raw = decodeURIComponent(raw.replace(/\+/g, ' '));
  } catch {
    // A stray % in there. The undecoded text is still worth a look.
  }
  const [clean, loose] = [findLinks(spoken), findLinks(raw)];
  // An unescaped link loses everything after its first &. The raw text still has it, dates included.
  if (loose.length === 1 && (loose[0]?.length ?? 0) > (clean[0]?.length ?? 0)) return { text: `${spoken.replace(/https?:\S+/g, '')}\n${loose[0]}` };
  return clean.length ? { text: spoken } : null;
}

const messageFor = (error: unknown) =>
  error instanceof ApiError && error.code === 'needs_name' ? "Airbnb didn't answer. You can still add it and give it a name." : problem(error);

function PreviewCard({ preview }: { preview: Preview }) {
  if (preview.state === 'none') return <p className="rounded-2xl border p-4 text-[15px]">{preview.message}</p>;
  const home = preview.state === 'ready' ? preview.home : null;
  return (
    <article className="overflow-hidden rounded-[22px] border bg-card" aria-busy={!home}>
      {home ? <Cover url={home.photos[0]} width={960} eager className="aspect-3/2 w-full" /> : <div className="shimmer aspect-3/2" />}
      <div className="px-4 pt-3.5 pb-4">
        {home ? (
          <>
            <div className="flex items-baseline gap-2.5">
              <h1 className="min-w-0 flex-1 text-xl">{home.title}</h1>
              <Rating home={home} />
            </div>
            <p className="mt-0.5 text-sm text-muted-foreground">{[where(home), sizes(home)].filter(Boolean).join(' · ')}</p>
          </>
        ) : (
          <>
            <div className="shimmer h-5 w-3/4 rounded-md" />
            <div className="shimmer mt-2.5 h-3.5 w-1/2 rounded-md" />
          </>
        )}
      </div>
    </article>
  );
}

function Choice({ busy, children, ...props }: React.ComponentProps<'button'> & { busy: boolean }) {
  return (
    <button type="button" className="group flex w-full items-center gap-3 py-2.5 text-left disabled:opacity-60" {...props}>
      {children}
      {busy ? (
        <LoaderCircle size={18} className="shrink-0 animate-spin text-muted-foreground" />
      ) : (
        <ChevronRight size={18} className="shrink-0 text-faint transition-transform group-hover:translate-x-0.5" />
      )}
    </button>
  );
}
