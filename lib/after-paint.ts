let waiting: (() => void)[] = [];

/**
 * Runs some work once the next frame is on screen. A card you let go of starts to fly in that frame,
 * and doesn't have to wait for React to deal the next one.
 */
export function afterPaint(work: () => void): void {
  if (waiting.push(work) > 1) return;
  const batch = waiting;
  const run = () => {
    if (waiting !== batch) return;
    waiting = [];
    for (const next of batch) next();
  };
  requestAnimationFrame(() => setTimeout(run));
  // A hidden tab never gets a frame.
  setTimeout(run, 100);
}
