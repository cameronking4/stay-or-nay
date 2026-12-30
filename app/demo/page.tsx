import type { Metadata } from 'next';
import { DemoApp } from '@/components/demo-app';

export const metadata: Metadata = {
  title: 'Interactive Demo',
  description: 'Try swiping through five made-up Airbnb homes with neighborhood maps and blind group voting. No sign-up required.',
  alternates: { canonical: '/demo' },
};

export default function Page() {
  return <DemoApp />;
}
