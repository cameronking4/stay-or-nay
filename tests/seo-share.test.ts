import { describe, expect, it } from 'vitest';
import robots from '@/app/robots';
import sitemap from '@/app/sitemap';
import { faqJsonLd, webAppJsonLd } from '@/lib/seo';
import { inviteText, matchShareText } from '@/lib/share';
import { LANDING_FAQS, USE_CASES } from '@/lib/use-cases';

describe('seo', () => {
  it('robots disallows private trip routes and advertises the sitemap', () => {
    const result = robots();
    const rule = Array.isArray(result.rules) ? result.rules[0] : result.rules;
    expect(rule?.allow).toBe('/');
    expect(rule?.disallow).toEqual(expect.arrayContaining(['/t/', '/me/', '/api/', '/add', '/rooms/']));
    expect(result.sitemap).toMatch(/\/sitemap\.xml$/);
  });

  it('sitemap includes core pages and every use-case page', () => {
    const urls = sitemap().map((entry) => new URL(entry.url).pathname);
    expect(urls).toEqual(expect.arrayContaining(['/', '/demo', '/setup', ...USE_CASES.map((item) => `/for/${item.slug}`)]));
  });

  it('builds valid WebApplication and FAQPage JSON-LD', () => {
    const app = webAppJsonLd(new URL('https://stay-or-nay.vercel.app'));
    expect(app['@type']).toBe('WebApplication');
    expect(app.isAccessibleForFree).toBe(true);
    expect(app.url).toBe('https://stay-or-nay.vercel.app');

    const faq = faqJsonLd(LANDING_FAQS);
    expect(faq['@type']).toBe('FAQPage');
    expect(faq.mainEntity).toHaveLength(LANDING_FAQS.length);
  });

  it('keeps SEO copy free of exclamation marks and em dashes', () => {
    const all = [
      ...LANDING_FAQS.flatMap((f) => [f.question, f.answer]),
      ...USE_CASES.flatMap((u) => [
        u.metaTitle,
        u.metaDescription,
        u.heading,
        u.lead,
        ...u.highlights.flatMap((h) => [h.title, h.body]),
        ...u.faqs.flatMap((f) => [f.question, f.answer]),
      ]),
    ];
    for (const line of all) {
      expect(line).not.toMatch(/[!—]/);
    }
  });
});

describe('share copy', () => {
  it('writes concise, zero-account invite text', () => {
    expect(inviteText({ title: 'Lake Tahoe', homes: [{}, {}, {}] as never[] })).toBe(
      'Vote on 3 homes for Lake Tahoe. Takes 30 seconds, no account needed.',
    );
    expect(inviteText({ title: 'New trip', homes: [] })).toBe(
      'Help me pick a place to stay. Swipe on the ones you like, no account needed.',
    );
  });

  it('writes match and settled messages for group chat', () => {
    const home = { title: 'Cedar A-frame', neighborhood: 'Tahoe City', area: 'Lake Tahoe' };
    expect(matchShareText(home, { title: 'Tahoe', members: [{}, {}] as never[] }, false)).toBe(
      'Both of us matched on Cedar A-frame in Tahoe City, Lake Tahoe for Tahoe.',
    );
    expect(matchShareText(home, { title: 'Tahoe', members: [{}, {}, {}, {}] as never[] }, true)).toBe(
      "It's settled. We're staying at Cedar A-frame in Tahoe City, Lake Tahoe for Tahoe.",
    );
  });
});
