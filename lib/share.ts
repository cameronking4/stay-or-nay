import { toast } from './toast';
import type { Trip } from './types';

export async function copy(text: string, done = 'Copied'): Promise<void> {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    // Older browsers, and pages opened over plain http.
    const box = document.createElement('textarea');
    box.value = text;
    box.style.cssText = 'position:fixed;opacity:0';
    document.body.append(box);
    box.select();
    document.execCommand('copy');
    box.remove();
  }
  toast(done);
}

/** The phone's own share sheet where there is one, the clipboard where there isn't. */
export async function share(text: string, url: string): Promise<void> {
  if (navigator.share) {
    try {
      await navigator.share({ title: 'Stay or Nay', text, url });
      return;
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return;
    }
  }
  await copy(url, 'Link copied. Paste it to your group.');
}

export const tripLink = (trip: Pick<Trip, 'id'>) => `${window.location.origin}/t/${trip.id}`;

export const inviteText = (trip: Trip) =>
  trip.title === 'New trip' ? 'Help me pick a place to stay.' : `Help me pick a place in ${trip.title}. Swipe on the ones you like.`;
