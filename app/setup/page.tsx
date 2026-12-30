import type { Metadata } from 'next';
import { SetupGuide } from '@/components/setup-guide';

export const metadata: Metadata = {
  title: 'Share straight from Airbnb',
  description: 'Swap airbnb.com for our address on any listing, import an entire Airbnb wishlist on laptop, or add Stay or Nay to your phone share sheet.',
  alternates: { canonical: '/setup' },
};

export default function Page() {
  return <SetupGuide shortcutUrl={process.env.NEXT_PUBLIC_SHORTCUT_URL || null} />;
}
