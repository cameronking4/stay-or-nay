/**
 * The site's own address, for link previews. Vercel fills in the production domain by itself;
 * set NEXT_PUBLIC_SITE_URL anywhere else.
 */
export function siteUrl(): URL {
  const own = process.env.NEXT_PUBLIC_SITE_URL;
  if (own) return new URL(own);
  const host =
    process.env.VERCEL_ENV === 'preview' ? process.env.VERCEL_URL : (process.env.VERCEL_PROJECT_PRODUCTION_URL ?? process.env.VERCEL_URL);
  return new URL(host ? `https://${host}` : 'http://localhost:3000');
}
