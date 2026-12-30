import type { MetadataRoute } from 'next';
import { siteUrl } from '@/lib/site';
import { USE_CASES } from '@/lib/use-cases';

export default function sitemap(): MetadataRoute.Sitemap {
  const base = siteUrl();
  const url = (path: string) => new URL(path, base).toString();
  const now = new Date();
  return [
    { url: url('/'), lastModified: now, changeFrequency: 'weekly', priority: 1 },
    { url: url('/demo'), lastModified: now, changeFrequency: 'monthly', priority: 0.9 },
    { url: url('/setup'), lastModified: now, changeFrequency: 'monthly', priority: 0.8 },
    ...USE_CASES.map((item) => ({
      url: url(`/for/${item.slug}`),
      lastModified: now,
      changeFrequency: 'monthly' as const,
      priority: 0.8,
    })),
  ];
}
