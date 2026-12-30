import type { NextConfig } from 'next';

const production = process.env.NODE_ENV === 'production';
// Vercel's comment toolbar only loads on preview deployments.
const toolbar = process.env.VERCEL_ENV === 'preview' ? ' https://vercel.live' : '';

/** Listing photos and the embed come straight from Airbnb. Everything else is ours, apart from the font. */
const policy = [
  `default-src 'self'${toolbar}`,
  `script-src 'self' 'unsafe-inline'${toolbar}`,
  `style-src 'self' 'unsafe-inline' https://fonts.googleapis.com${toolbar}`,
  `font-src 'self' https://fonts.gstatic.com${toolbar}`,
  `img-src 'self' data: blob: https://*.muscache.com${toolbar}`,
  `connect-src 'self'${toolbar}`,
  `frame-src 'self' https://www.airbnb.com${toolbar}`,
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ');

const config: NextConfig = {
  poweredByHeader: false,
  devIndicators: false,
  // Without this, `next dev` only works on the machine it runs on.
  allowedDevOrigins: process.env.DEV_HOSTS?.split(',').map((host) => host.trim()),
  // `next dev` keeps a short note about its bundled docs in AGENTS.md. That one is useful; the upgrade reminders aren't.
  experimental: { agentUpgrade: false },
  // Local development only. Vercel uses Postgres, so leave the bundled database out of the functions.
  serverExternalPackages: ['@electric-sql/pglite'],
  outputFileTracingExcludes: { '/*': ['./node_modules/@electric-sql/**'] },
  async headers() {
    const headers = [
      { key: 'X-Content-Type-Options', value: 'nosniff' },
      { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
      { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
    ];
    // The dev server needs eval, so the policy is for real builds.
    if (production) headers.push({ key: 'Content-Security-Policy', value: policy });
    return [{ source: '/:path*', headers }];
  },
};

export default config;
