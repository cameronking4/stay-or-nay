import { useEffect, useState } from 'react';
import { call } from './api';
import type { Home, HomeArea } from './types';

const asked = new Map<string, Promise<HomeArea | null>>();
const known = new Map<string, HomeArea>();

const addressOf = (tripId: string, home: Home) => (tripId === 'demo' ? `/demo/${home.id}.json` : `/api/trips/${tripId}/homes/${home.id}/area`);

function ask(address: string): Promise<HomeArea | null> {
  let answer = asked.get(address);
  if (!answer) {
    answer = call<HomeArea>('GET', address, undefined, 30).then(
      (area) => {
        known.set(address, area);
        return area;
      },
      () => {
        // Ask again the next time this home comes up.
        asked.delete(address);
        return null;
      },
    );
    asked.set(address, answer);
  }
  return answer;
}

/** What's around a home. Undefined while it loads, null when there's no map to show. */
export function useArea(tripId: string, home: Home): HomeArea | null | undefined {
  const address = home.lat == null || home.lng == null ? null : addressOf(tripId, home);
  const [area, setArea] = useState(() => (address ? known.get(address) : null));
  useEffect(() => {
    if (!address) return setArea(null);
    let current = true;
    setArea(known.get(address));
    void ask(address).then((answer) => current && setArea(answer));
    return () => {
      current = false;
    };
  }, [address]);
  return area;
}
