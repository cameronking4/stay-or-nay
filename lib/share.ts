import { formatStay } from './dates';
import { place, where } from './place';
import { toast } from './toast';
import type { Home, Trip } from './types';
import { count } from './utils';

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

/** The phone's own share sheet where there is one, a ready-to-paste message on clipboard where there isn't. */
export async function share(text: string, url: string): Promise<void> {
  if (navigator.share) {
    try {
      await navigator.share({ title: 'Stay or Nay', text, url });
      return;
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return;
    }
  }
  const message = text ? `${text}\n${url}` : url;
  await copy(message, 'Copied. Paste it to your group.');
}

export const tripLink = (trip: Pick<Trip, 'id'>) => `${window.location.origin}/t/${trip.id}`;

export function inviteText(trip: Pick<Trip, 'title' | 'homes'>): string {
  const n = trip.homes.length;
  const placeName = trip.title === 'New trip' ? '' : trip.title;
  if (n && placeName) return `Vote on ${count(n, 'home')} for ${placeName}. Takes 30 seconds, no account needed.`;
  if (n) return `Vote on ${count(n, 'home')} for our trip. Takes 30 seconds, no account needed.`;
  if (placeName) return `Help me pick a place in ${placeName}. Add Airbnbs and swipe, no account needed.`;
  return 'Help me pick a place to stay. Swipe on the ones you like, no account needed.';
}

export function matchShareText(home: Pick<Home, 'title' | 'neighborhood' | 'area'>, trip: Pick<Trip, 'title' | 'members'>, settled: boolean): string {
  const spot = place(home);
  const at = spot ? ` in ${spot}` : '';
  const tripName = trip.title === 'New trip' ? '' : ` for ${trip.title}`;
  if (settled) return `It's settled. We're staying at ${home.title}${at}${tripName}.`;
  const party = trip.members.length;
  const who = party === 2 ? 'Both of us' : `All ${party} of us`;
  return `${who} matched on ${home.title}${at}${tripName}.`;
}

/** Draws a crisp 9:16 recap PNG on an offscreen canvas (no cross-origin photos, so it never taints). */
export async function shareRecapCard(home: Home, trip: Trip, settled: boolean): Promise<void> {
  try {
    const blob = await drawRecap(home, trip, settled);
    if (!blob) {
      toast('Could not create the card.');
      return;
    }
    const file = new File([blob], settled ? 'stay-or-nay-settled.png' : 'stay-or-nay-match.png', { type: 'image/png' });
    const text = matchShareText(home, trip, settled);
    if (navigator.share && navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ title: 'Stay or Nay', text, files: [file] });
        return;
      } catch (error) {
        if (error instanceof DOMException && error.name === 'AbortError') return;
      }
    }
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = file.name;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast('Recap card saved');
  } catch {
    toast('Could not create the card.');
  }
}

async function drawRecap(home: Home, trip: Trip, settled: boolean): Promise<Blob | null> {
  const width = 1080;
  const height = 1920;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const font = "'Google Sans', system-ui, -apple-system, 'Segoe UI', sans-serif";

  // True black background with a subtle orange ambient glow behind the hero badge.
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, width, height);
  const glow = ctx.createRadialGradient(width / 2, 540, 40, width / 2, 540, 620);
  glow.addColorStop(0, 'rgba(255, 106, 61, 0.28)');
  glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);

  // Header brand mark.
  ctx.fillStyle = '#fafafa';
  ctx.font = `600 42px ${font}`;
  ctx.textAlign = 'center';
  ctx.fillText('Stay or Nay', width / 2, 170);

  // Status pill.
  const badge = settled ? "IT'S SETTLED" : "IT'S A MATCH";
  ctx.font = `700 32px ${font}`;
  const pillW = ctx.measureText(badge).width + 84;
  const pillX = (width - pillW) / 2;
  const pillY = 420;
  roundRect(ctx, pillX, pillY, pillW, 74, 37);
  ctx.fillStyle = '#ff6a3d';
  ctx.fill();
  ctx.fillStyle = '#1c0800';
  ctx.textBaseline = 'middle';
  ctx.fillText(badge, width / 2, pillY + 38);

  // Headline.
  const party = trip.members.length;
  const headline = settled
    ? "We're staying here"
    : party === 2
      ? 'Both of you agreed'
      : `All ${party} of you agreed`;
  ctx.fillStyle = '#fafafa';
  ctx.font = `700 84px ${font}`;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(headline, width / 2, 625);

  // Home card container.
  const cardX = 88;
  const cardY = 735;
  const cardW = width - cardX * 2;
  const cardH = 660;
  roundRect(ctx, cardX, cardY, cardW, cardH, 48);
  ctx.fillStyle = '#0f0f11';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#28282c';
  ctx.stroke();

  // Neighborhood / area eyebrow inside the card.
  ctx.textAlign = 'left';
  const spot = where(home) || (trip.title !== 'New trip' ? trip.title : 'Group pick');
  ctx.fillStyle = '#ff8159';
  ctx.font = `600 38px ${font}`;
  ctx.fillText(truncate(ctx, spot, cardW - 128), cardX + 64, cardY + 115);

  // Home title wrapped up to 3 lines.
  ctx.fillStyle = '#fafafa';
  ctx.font = `700 64px ${font}`;
  const lines = wrapText(ctx, home.title, cardW - 128, 3);
  lines.forEach((line, index) => {
    ctx.fillText(line, cardX + 64, cardY + 215 + index * 82);
  });

  // Trip meta line near bottom of card.
  const dates = formatStay(trip.checkIn, trip.checkOut);
  const meta = [trip.title !== 'New trip' ? trip.title : null, dates, party > 1 ? `${party} people` : null].filter(Boolean).join(' · ');
  ctx.fillStyle = '#a8a8b0';
  ctx.font = `500 34px ${font}`;
  ctx.fillText(truncate(ctx, meta || 'Picked by blind group vote', cardW - 128), cardX + 64, cardY + cardH - 76);

  // Footer attribution.
  const host = typeof window !== 'undefined' ? window.location.host : 'stay-or-nay.vercel.app';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#a8a8b0';
  ctx.font = `500 32px ${font}`;
  ctx.fillText('Picked with blind group voting on', width / 2, 1690);
  ctx.fillStyle = '#fafafa';
  ctx.font = `600 38px ${font}`;
  ctx.fillText(host, width / 2, 1748);

  return new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function truncate(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let cut = text;
  while (cut.length > 1 && ctx.measureText(`${cut}...`).width > maxWidth) cut = cut.slice(0, -1);
  return `${cut.trimEnd()}...`;
}

function wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, maxLines: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth || !current) {
      current = candidate;
    } else {
      lines.push(current);
      current = word;
      if (lines.length === maxLines - 1) break;
    }
  }
  const rest = words.slice(lines.join(' ').split(/\s+/).filter(Boolean).length).join(' ');
  if (rest) lines.push(truncate(ctx, rest, maxWidth));
  else if (current) lines.push(truncate(ctx, current, maxWidth));
  return lines.slice(0, maxLines);
}
