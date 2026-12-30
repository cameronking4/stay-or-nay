'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { call, problem } from '@/lib/api';
import { handOff } from '@/lib/local';
import { toast } from '@/lib/toast';
import { AddBox } from './add-box';
import { Button, button } from './ui/button';

/** Starts a trip straight from a static use-case page using the same input as the front door. */
export function UseCaseStart() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  const start = async (text: string) => {
    setBusy(true);
    try {
      const { id, links } = await call<{ id: string; links: string[] }>('POST', '/api/trips', { text });
      if (links.length) handOff(id, [{ text }]);
      router.push(`/t/${id}`);
    } catch (error) {
      toast(problem(error));
      setBusy(false);
    }
  };

  return (
    <div className="w-full max-w-[460px]">
      <AddBox onLinks={start} busy={busy} className="w-full" />
      <div className="mt-3 -ml-4 flex flex-wrap gap-x-1">
        <Button variant="text" size="md" onClick={() => start('')} disabled={busy}>
          Start with an empty trip
        </Button>
        <Link href="/demo" className={button({ variant: 'text', size: 'md' })}>
          Try the demo
        </Link>
      </div>
    </div>
  );
}
