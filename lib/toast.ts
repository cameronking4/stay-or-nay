/** One short message at a time, shown near the top. */
type Toast = { id: number; text: string } | null;

let current: Toast = null;
let timer: ReturnType<typeof setTimeout>;
const listeners = new Set<() => void>();

const set = (next: Toast) => {
  current = next;
  for (const listener of listeners) listener();
};

export function toast(text: string): void {
  clearTimeout(timer);
  set({ id: (current?.id ?? 0) + 1, text });
  timer = setTimeout(() => set(null), 2_800);
}

export const toastStore = {
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
  get: () => current,
};
