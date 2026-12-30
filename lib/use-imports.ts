import { useCallback, useRef, useState } from 'react';
import { findLinks, withContext } from './airbnb';
import { ApiError, problem } from './api';
import type { Incoming } from './local';
import { toast } from './toast';
import type { TripApi } from './use-trip';
import { count } from './utils';

export type Import = Incoming & {
  key: string;
  url: string;
  status: 'loading' | 'needs_name' | 'failed';
  message: string;
  /** A first try at a name, from the share text. */
  guess: string;
  /** False when trying again would get the same answer. */
  again: boolean;
};

export type Imports = {
  items: Import[];
  /** Returns false when there was no Airbnb link in there. */
  start: (incoming: Incoming[]) => boolean;
  retry: (item: Import, title?: string) => void;
  dismiss: (key: string) => void;
};

const AT_ONCE = 3;
let serial = 0;

/** Brings links in a few at a time, and keeps the ones that need a hand on screen. */
export function useImports(add: TripApi['add']): Imports {
  const [items, setItems] = useState<Import[]>([]);
  const queue = useRef<{ item: Import; title?: string; batch: { size: number; done: number; added: number } }[]>([]);
  const running = useRef(0);

  const patch = (key: string, change: Partial<Import>) =>
    setItems((all) => all.map((item) => (item.key === key ? { ...item, ...change } : item)));
  const dismiss = useCallback((key: string) => setItems((all) => all.filter((item) => item.key !== key)), []);

  const pump = useCallback(async () => {
    if (running.current >= AT_ONCE) return;
    const next = queue.current.shift();
    if (!next) return;
    running.current++;
    const { item, title, batch } = next;
    try {
      const added = await add({ text: item.text, page: item.page, manual: title ? { title } : undefined });
      dismiss(item.key);
      if (!added.already) batch.added++;
      if (batch.size === 1) toast(added.already ? `${added.title} is already on the list` : `Added ${added.title}`);
    } catch (error) {
      const needsName = error instanceof ApiError && error.code === 'needs_name';
      patch(item.key, {
        status: needsName ? 'needs_name' : 'failed',
        message: problem(error),
        again: !(error instanceof ApiError) || error.status === 0 || error.status === 429 || error.status >= 500,
        guess: needsName ? String(error.data.guess ?? '') : '',
      });
    }
    running.current--;
    if (++batch.done === batch.size && batch.size > 1 && batch.added) toast(`Added ${count(batch.added, 'home')}`);
    void pump();
  }, [add, dismiss]);

  const start = useCallback(
    (incoming: Incoming[]) => {
      const fresh = incoming.flatMap(({ text, page }) => {
        const links = findLinks(text);
        return links.map((url): Import => {
          const words = links.length === 1 ? withContext(text, url) : url;
          return { key: `import-${++serial}`, url, text: words, page, status: 'loading', message: '', guess: '', again: true };
        });
      });
      if (!fresh.length) return false;
      setItems((all) => [...fresh, ...all]);
      const batch = { size: fresh.length, done: 0, added: 0 };
      queue.current.push(...fresh.map((item) => ({ item, batch })));
      for (let i = 0; i < AT_ONCE; i++) void pump();
      return true;
    },
    [pump],
  );

  const retry = useCallback(
    (item: Import, title?: string) => {
      patch(item.key, { status: 'loading' });
      queue.current.push({ item, title, batch: { size: 1, done: 0, added: 0 } });
      void pump();
    },
    [pump],
  );

  return { items, start, retry, dismiss };
}
