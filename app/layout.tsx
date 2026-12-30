import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { themeScript } from '@/components/theme';
import { TipProvider } from '@/components/ui/tip';
import { Toaster } from '@/components/ui/toaster';
import { siteUrl } from '@/lib/site';
import './globals.css';

const description = 'Drop in homes from Airbnb, send one link to your group, and swipe until you all agree on one.';

export const metadata: Metadata = {
  metadataBase: siteUrl(),
  title: { default: 'Stay or Nay', template: '%s · Stay or Nay' },
  description,
  applicationName: 'Stay or Nay',
  appleWebApp: { capable: true, title: 'Stay or Nay', statusBarStyle: 'default' },
  formatDetection: { telephone: false },
  openGraph: { siteName: 'Stay or Nay', title: 'Stay or Nay', description, type: 'website' },
  twitter: { card: 'summary_large_image' },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#ffffff' },
    { media: '(prefers-color-scheme: dark)', color: '#000000' },
  ],
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    // The theme script changes this element before React sees it.
    <html lang="en" data-theme="light" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Google+Sans:wght@400..700&display=swap" />
      </head>
      <body>
        <TipProvider>{children}</TipProvider>
        <Toaster />
      </body>
    </html>
  );
}
