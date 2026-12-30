import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { themeScript } from '@/components/theme';
import { TipProvider } from '@/components/ui/tip';
import { Toaster } from '@/components/ui/toaster';
import { SEO_DESCRIPTION, SEO_TITLE, webAppJsonLd } from '@/lib/seo';
import { siteUrl } from '@/lib/site';
import './globals.css';

const baseUrl = siteUrl();
const ogDescription = 'Drop in Airbnb links, send one invite link, and swipe with blind votes and area maps until your group matches on one.';

export const metadata: Metadata = {
  metadataBase: baseUrl,
  title: { default: SEO_TITLE, template: '%s · Stay or Nay' },
  description: SEO_DESCRIPTION,
  applicationName: 'Stay or Nay',
  keywords: [
    'group Airbnb voting',
    'vote on Airbnb listings with friends',
    'Airbnb wishlist poll',
    'group trip accommodation planner',
    'Tinder for Airbnb',
    'collaborative vacation rental shortlist',
  ],
  alternates: { canonical: '/' },
  appleWebApp: { capable: true, title: 'Stay or Nay', statusBarStyle: 'default' },
  formatDetection: { telephone: false },
  openGraph: {
    siteName: 'Stay or Nay',
    title: 'Stay or Nay: Swipe on Airbnb homes with friends',
    description: ogDescription,
    type: 'website',
    url: '/',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Stay or Nay: Swipe on Airbnb homes with friends',
    description: ogDescription,
  },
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
  const jsonLd = webAppJsonLd(baseUrl);
  return (
    // The theme script changes this element before React sees it.
    <html lang="en" data-theme="light" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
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

