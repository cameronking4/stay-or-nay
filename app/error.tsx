'use client';

import { useEffect } from 'react';
import { Button } from '@/components/ui/button';

export default function ErrorPage({ error }: { error: Error & { digest?: string } }) {
  useEffect(() => console.error(error), [error]);
  return (
    <main className="shell items-center justify-center px-6 text-center">
      <h1 className="text-[30px] tracking-[-0.035em]">That didn't load</h1>
      <p className="mt-2.5 max-w-[34ch] text-muted-foreground">Your votes are safe. Give it another go.</p>
      <Button variant="primary" className="mt-6" onClick={() => window.location.reload()}>
        Reload
      </Button>
      {error.digest && <p className="mt-4 text-[13px] text-muted-foreground">Code {error.digest}</p>}
    </main>
  );
}
