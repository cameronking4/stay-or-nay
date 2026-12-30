import type { Metadata } from 'next';
import { SetupGuide } from '@/components/setup-guide';

export const metadata: Metadata = {
  title: 'Share straight from Airbnb',
  description: 'Put Stay or Nay in your phone or browser so any Airbnb home is two taps from your list.',
};

export default function Page() {
  return <SetupGuide shortcutUrl={process.env.NEXT_PUBLIC_SHORTCUT_URL || null} />;
}
