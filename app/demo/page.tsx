import type { Metadata } from 'next';
import { DemoApp } from '@/components/demo-app';

export const metadata: Metadata = {
  title: 'Demo',
  description: 'Swipe through five made-up homes with two made-up friends.',
};

export default function Page() {
  return <DemoApp />;
}
