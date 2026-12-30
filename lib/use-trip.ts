import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { PageParts } from './airbnb';
import { ApiError, call, problem } from './api';
import { load, save } from './local';
import { applyVote, carryOver } from './rank';
import { toast } from './toast';
import type { Stay, Trip, VoteValue } from './types';

export type AddInput = { text: string; page?: PageParts; manual?: Manual };
/** What someone types when Airbnb doesn't answer. */
export type Manual = { title: string; area?: string };
export type Added = { homeId: string; already: boolean; title: string };

/** Everything the trip screens can do. The demo has its own version that never leaves the browser. */
export type TripApi = {
  trip: Trip;
  demo: boolean;
  /** Set once this trip is no longer yours to see. */
  gone: 'deleted' | 'removed' | null;
  vote: (homeId: string, value: VoteValue) => void;
  add: (input: AddInput) => Promise<Added>;
  removeHome: (homeId: string) => Promise<void>;
  setNote: (homeId: string, note: string | null) => Promise<void>;
  setWinner: (homeId: string | null) => Promise<void>;
  update: (details: Stay & { name: string | null }) => Promise<void>;
  rename: (name: string) => Promise<void>;
  removeMember: (memberId: string) => Promise<void>;
  deleteTrip: () => Promise<void>;
};

const FAST = 2_500;

type Vote = { homeId: string; value: VoteValue };

/** Quick while things are happening, slower the longer nothing does. */
const pause = (quiet: number) => (quiet < 40 ? FAST : quiet < 120 ? FAST * 2 : FAST * 4);

/**
 * Keeps a trip up to date. Votes show up right away and are sent in order behind the scenes;
 * everyone else's changes arrive by asking the server whether the version moved.
 */
export function useTrip(initial: Trip): TripApi {
  const path = `/api/trips/${initial.id}`;
  const unsent = `stay-or-nay:unsent:${initial.id}`;
  const [server, setServer] = useState(initial);
  const [pending, setPending] = useState<ReadonlyMap<string, VoteValue>>(new Map());
  const [gone, setGone] = useState<TripApi['gone']>(null);
  const latest = useRef(initial);
  const outbox = useRef<Vote[]>([]);
  const sending = useRef(false);
  const quiet = useRef(0);

  const accept = useCallback((next: Trip) => {
    // Answers can arrive out of order. Never go back in time.
    if (next.version < latest.current.version) return;
    latest.current = carryOver(latest.current, next);
    quiet.current = 0;
    setServer(latest.current);
  }, []);

  /** Returns true when the error means we've lost the trip. */
  const lost = useCallback((error: unknown) => {
    if (!(error instanceof ApiError)) return false;
    if (error.code === 'not_found') setGone('deleted');
    else if (error.code === 'not_member' || error.code === 'no_session') setGone('removed');
    else return false;
    return true;
  }, []);

  const flush = useCallback(async () => {
    if (sending.current) return;
    sending.current = true;
    while (outbox.current.length) {
      const next = outbox.current[0]!;
      try {
        accept(await call<Trip>('PUT', `${path}/votes`, next));
      } catch (error) {
        if (lost(error)) {
          save(unsent, []);
          break;
        }
        if (error instanceof ApiError && (error.status === 0 || error.status >= 500)) {
          // Keep the vote and try again with the next poll.
          sending.current = false;
          return;
        }
        if (!(error instanceof ApiError && error.code === 'home_gone')) toast(problem(error));
      }
      outbox.current.shift();
      save(unsent, outbox.current);
      if (!outbox.current.some((vote) => vote.homeId === next.homeId)) {
        setPending((all) => new Map([...all].filter(([homeId]) => homeId !== next.homeId)));
      }
    }
    sending.current = false;
  }, [accept, lost, path, unsent]);

  // Votes from last time that never made it out: no signal, or the tab was closed too soon.
  useEffect(() => {
    const left = load<Vote[]>(unsent, []);
    if (!left.length || outbox.current.length) return;
    outbox.current = left;
    setPending(new Map(left.map((vote) => [vote.homeId, vote.value])));
  }, [unsent]);

  useEffect(() => {
    if (gone) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let stopped = false;
    const check = async () => {
      clearTimeout(timer);
      if (stopped || document.hidden) return;
      void flush();
      try {
        const next = await call<Trip | undefined>('GET', `${path}?v=${latest.current.version}`);
        if (stopped) return;
        if (next) accept(next);
        else quiet.current++;
      } catch (error) {
        if (stopped || lost(error)) return;
        quiet.current += 4;
      }
      timer = setTimeout(check, pause(quiet.current));
    };
    const wake = () => {
      if (document.hidden) return;
      quiet.current = 0;
      void check();
    };
    // Right away, because the browser's back button can bring back an old copy of the page.
    void check();
    document.addEventListener('visibilitychange', wake);
    window.addEventListener('online', wake);
    return () => {
      stopped = true;
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', wake);
      window.removeEventListener('online', wake);
    };
  }, [accept, flush, gone, lost, path]);

  const vote = useCallback(
    (homeId: string, value: VoteValue) => {
      quiet.current = 0;
      setPending((all) => new Map([...all].filter(([id]) => id !== homeId)).set(homeId, value));
      outbox.current.push({ homeId, value });
      save(unsent, outbox.current);
      void flush();
    },
    [flush, unsent],
  );

  const send = useCallback(
    async <T,>(method: Parameters<typeof call>[0], tail: string, body?: unknown, seconds?: number): Promise<T> => {
      try {
        return await call<T>(method, path + tail, body, seconds);
      } catch (error) {
        lost(error);
        throw error;
      }
    },
    [lost, path],
  );

  const actions = useMemo(
    () => ({
      add: async (input: AddInput): Promise<Added> => {
        const { trip, homeId, already } = await send<{ trip: Trip; homeId: string; already: boolean }>(
          'POST',
          '/homes',
          input,
          35, // Reading a listing can take a while.
        );
        accept(trip);
        return { homeId, already, title: trip.homes.find((home) => home.id === homeId)?.title ?? 'Home' };
      },
      removeHome: async (homeId: string) => accept(await send<Trip>('DELETE', `/homes/${homeId}`)),
      setNote: async (homeId: string, note: string | null) => accept(await send<Trip>('PATCH', `/homes/${homeId}`, { note })),
      setWinner: async (homeId: string | null) => accept(await send<Trip>('PUT', '/winner', { homeId })),
      update: async (details: Stay & { name: string | null }) => accept(await send<Trip>('PATCH', '', details)),
      rename: async (name: string) => {
        await call('PATCH', '/api/me', { name });
        accept(await send<Trip>('GET', ''));
      },
      removeMember: async (memberId: string) => {
        const { trip } = await send<{ trip: Trip | null }>('DELETE', `/members/${memberId}`);
        if (trip) accept(trip);
      },
      deleteTrip: async () => {
        await send('DELETE', '');
      },
    }),
    [accept, send],
  );

  const trip = useMemo(() => [...pending].reduce((now, [homeId, value]) => applyVote(now, homeId, value), server), [pending, server]);

  return { trip, demo: false, gone, vote, ...actions };
}
