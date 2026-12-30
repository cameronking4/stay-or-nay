import { ImageResponse } from 'next/og';
import { formatStay } from '@/lib/dates';
import { getDb } from '@/lib/db';
import { isId } from '@/lib/ids';
import { getInvite } from '@/lib/trips';
import { count } from '@/lib/utils';

export const alt = 'A trip on Stay or Nay';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';
export const dynamic = 'force-dynamic';

/** The picture a group chat shows next to the trip link. Words and shapes only, so it's quick and has nothing to go stale. */
export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const trip = isId(id) ? await getInvite((await getDb()).query, id) : null;
  const title = trip && trip.title !== 'New trip' ? trip.title : 'Where should we stay?';
  const line = [
    trip && formatStay(trip.checkIn, trip.checkOut),
    trip?.homes && `${count(trip.homes, 'home')} to swipe`,
    trip && trip.members.length > 1 && `${trip.members.length} in the group`,
  ]
    .filter(Boolean)
    .join(' · ');
  const from = trip?.from ? `${trip.from} wants your vote` : 'Your vote counts';
  const badge = 'Blind voting · No account';
  const font = await googleSans(`Stay or Nay ${title}${line}${from}${badge}`);

  return new ImageResponse(
    <div style={{ width: '100%', height: '100%', display: 'flex', background: '#000', color: '#fafafa', padding: '64px 72px', fontFamily: 'Sans' }}>
      <div style={{ display: 'flex', flexDirection: 'column', flex: 1, paddingRight: 40 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 16, fontSize: 34 }}>
            <Mark size={44} />
            Stay or Nay
          </div>
          <div
            style={{
              display: 'flex',
              fontSize: 22,
              color: '#d4d4d8',
              background: '#1a1a1d',
              border: '1px solid #34343a',
              borderRadius: 999,
              padding: '10px 20px',
            }}
          >
            {badge}
          </div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', marginTop: 'auto' }}>
          <div style={{ fontSize: 36, color: '#ff8159' }}>{from}</div>
          <div style={{ fontSize: title.length > 26 ? 72 : 96, lineHeight: 1.04, letterSpacing: '-0.04em', marginTop: 14 }}>{title}</div>
          {line && <div style={{ fontSize: 34, color: '#a8a8b0', marginTop: 22 }}>{line}</div>}
        </div>
      </div>
      <div style={{ display: 'flex', position: 'relative', width: 330, height: 502 }}>
        <Card tilt={-9} left={-26} top={52} />
        <Card tilt={8} left={36} top={44} />
        <Card tilt={3} left={6} top={26} hot />
      </div>
    </div>,
    {
      ...size,
      // The default is a year. A trip can be renamed five minutes later.
      headers: { 'cache-control': 'public, max-age=300, s-maxage=300' },
      ...(font ? { fonts: [{ name: 'Sans', data: font, weight: 600 as const, style: 'normal' as const }] } : {}),
    },
  );
}

const HOUSE = 'M3.2 10.6 12 3.4l8.8 7.2V19a2 2 0 0 1-2 2H5.2a2 2 0 0 1-2-2z';
const HEART = 'M12 21s-8.500-5-8.500-11.200A4.800 4.800 0 0 1 12 6.900a4.800 4.800 0 0 1 8.500 2.900C20.500 16 12 21 12 21z';

const Mark = ({ size }: { size: number }) => (
  <svg viewBox="0 0 24 24" width={size} height={size}>
    <path d={HOUSE} fill="none" stroke="#fafafa" strokeWidth="1.9" strokeLinejoin="round" />
    <path fill="#ff6a3d" transform="translate(5.6 6.200) scale(0.530)" d={HEART} />
  </svg>
);

const Card = ({ tilt, left, top, hot }: { tilt: number; left: number; top: number; hot?: boolean }) => (
  <div
    style={{
      position: 'absolute',
      left,
      top,
      width: 300,
      height: 400,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: 36,
      transform: `rotate(${tilt}deg)`,
      background: hot ? '#ff6a3d' : '#1a1a1d',
      border: hot ? 'none' : '2px solid #34343a',
    }}
  >
    {hot && (
      <svg viewBox="0 0 24 24" width={150} height={150}>
        <path fill="#1c0800" d={HEART} />
      </svg>
    )}
  </div>
);

/** Just the letters we need. If Google Fonts is slow or unreachable, the built-in font does fine. */
async function googleSans(text: string): Promise<ArrayBuffer | null> {
  try {
    const signal = AbortSignal.timeout(2_000);
    const css = await fetch(`https://fonts.googleapis.com/css2?family=Google+Sans:wght@600&text=${encodeURIComponent(text)}`, { signal });
    const url = (await css.text()).match(/src: url\((.+?)\) format\('(?:opentype|truetype)'\)/)?.[1];
    if (!url) return null;
    const file = await fetch(url, { signal });
    return file.ok ? withoutLigatures(await file.arrayBuffer()) : null;
  } catch {
    return null;
  }
}

/** The image library crashes on Google Sans's ligature table. Renaming the table makes it look the other way. */
function withoutLigatures(font: ArrayBuffer): ArrayBuffer {
  const view = new DataView(font);
  const GSUB = 0x47535542;
  for (let i = 0; i < view.getUint16(4); i++) {
    const at = 12 + i * 16;
    if (view.getUint32(at) === GSUB) view.setUint32(at, 0x78787878);
  }
  return font;
}
