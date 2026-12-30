'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { demoLateVote, demoTrip, demoVote, LATE } from '@/lib/demo';
import { save } from '@/lib/local';
import type { VoteValue } from '@/lib/types';
import type { TripApi } from '@/lib/use-trip';
import { TripScreen } from './trip-app';

const nothing = async () => {};

/** The real screens with a made-up trip behind them. Nothing here talks to the server. */
export function DemoApp() {
  const [trip, setTrip] = useState(demoTrip);
  // Start clean every time, or a second visit would skip the matches.
  const [ready, setReady] = useState(false);
  useEffect(() => {
    save(`stay-or-nay:seen:${trip.id}`, []);
    setReady(true);
  }, [trip.id]);

  const done = trip.homes.every((home) => home.myVote !== 0);
  const waiting = trip.members.some((member) => member.id === LATE.member && member.voted < trip.homes.length);
  useEffect(() => {
    if (!done || !waiting) return;
    const timer = setTimeout(() => setTrip(demoLateVote), 5_000);
    return () => clearTimeout(timer);
  }, [done, waiting]);

  const vote = useCallback((homeId: string, value: VoteValue) => setTrip((now) => demoVote(now, homeId, value)), []);
  const api = useMemo(
    (): TripApi => ({
      trip,
      demo: true,
      gone: null,
      vote,
      setWinner: async (winnerId) => setTrip((now) => ({ ...now, winnerId })),
      removeHome: async (id) =>
        setTrip((now) => ({ ...now, homes: now.homes.filter((home) => home.id !== id), winnerId: now.winnerId === id ? null : now.winnerId })),
      setNote: async (id, note) => setTrip((now) => ({ ...now, homes: now.homes.map((home) => (home.id === id ? { ...home, note } : home)) })),
      add: async () => ({ homeId: '', already: true, title: '' }),
      update: nothing,
      rename: nothing,
      removeMember: nothing,
      deleteTrip: nothing,
    }),
    [trip, vote],
  );
  return ready ? <TripScreen api={api} /> : <div className="shell" />;
}
