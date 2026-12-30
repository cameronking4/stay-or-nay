import { useSyncExternalStore } from 'react';

/** The same size at which the stylesheet lays cards out sideways. */
const ROOMY = '(min-width: 900px) and (min-height: 560px)';

const watch = (changed: () => void) => {
  const query = matchMedia(ROOMY);
  query.addEventListener('change', changed);
  return () => query.removeEventListener('change', changed);
};

/** True on a laptop. Keeps phones from loading photos they have no room for. */
export const useRoomy = () =>
  useSyncExternalStore(
    watch,
    () => matchMedia(ROOMY).matches,
    () => false,
  );
