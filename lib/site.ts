export const PRODUCTION_URL = 'https://stay-or-nay.vercel.app';

/**
 * The site's own address, for link previews, canonical URLs and sitemaps.
 * Vercel fills in the production domain by itself; set NEXT_PUBLIC_SITE_URL anywhere else.
 */
export function siteUrl(): URL {
  const own = process.env.NEXT_PUBLIC_SITE_URL;
  if (own) return new URL(own);
  const host =
    process.env.VERCEL_ENV === 'preview' ? process.env.VERCEL_URL : (process.env.VERCEL_PROJECT_PRODUCTION_URL ?? process.env.VERCEL_URL);
  if (host) return new URL(`https://${host}`);
  return new URL(process.env.NODE_ENV === 'production' ? PRODUCTION_URL : 'http://localhost:3000');
}

