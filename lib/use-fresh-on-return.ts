import { useRouter } from 'next/navigation';
import { useEffect } from 'react';

let loaded = false;

/** Going back to a page shows the copy the browser kept. This asks the server again, except on a full page load. */
export function useFreshOnReturn(): void {
  const router = useRouter();
  useEffect(() => {
    if (loaded) router.refresh();
    loaded = true;
  }, [router]);
}
