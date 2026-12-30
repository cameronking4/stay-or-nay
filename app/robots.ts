import type { MetadataRoute } from 'next';
import { siteUrl } from '@/lib/site';

export default function robots(): MetadataRoute.Robots {
  const base = siteUrl();
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: ['/t/', '/me/', '/api/', '/add', '/rooms/'],
    },
    sitemap: new URL('/sitemap.xml', base).toString(),
  };
}
