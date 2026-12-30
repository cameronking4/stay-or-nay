import { describe, expect, it } from 'vitest';
import { bookmarklet } from '@/lib/bookmarklet';

/** Runs the bookmarklet against a pretend page and returns what it would open. */
function run(href: string, page: { meta?: Record<string, string>; ld?: string[]; links?: string[] }) {
  const opened: string[] = [];
  const alerts: string[] = [];
  const document = {
    querySelector: (css: string) => {
      const name = css.match(/og:(\w+)/)?.[1] ?? '';
      return page.meta?.[name] ? { content: page.meta[name] } : null;
    },
    querySelectorAll: (css: string) =>
      css.startsWith('script')
        ? (page.ld ?? []).map((textContent) => ({ textContent }))
        : (page.links ?? []).map((link) => ({ href: link, getClientRects: () => [1] })),
  };
  const window = { open: (url: string) => opened.push(url) };
  const code = decodeURIComponent(bookmarklet('https://stay.example').replace(/^javascript:/, ''));
  new Function('document', 'window', 'location', 'alert', code)(document, window, new URL(href), (text: string) => alerts.push(text));
  const [url] = opened;
  return { alerts, url, sent: url ? JSON.parse(decodeURIComponent(url.split('#')[1]!)) : null };
}

describe('the bookmarklet', () => {
  it("sends a home's own preview", () => {
    const href = 'https://www.airbnb.com/rooms/123456?check_in=2027-03-05';
    const { url, sent } = run(href, { meta: { url: 'https://www.airbnb.com/rooms/123456', title: 'Cabin in X' }, ld: ['{"a":"é & <b>"}'] });
    expect(url).toMatch(/^https:\/\/stay\.example\/add#/);
    expect(sent).toEqual({
      text: href,
      page: { ogUrl: 'https://www.airbnb.com/rooms/123456', ogTitle: 'Cabin in X', ogDescription: null, ogImage: null, jsonLd: ['{"a":"é & <b>"}'] },
    });
  });

  it('collects the homes on a wishlist, in order, once each, 20 at most', () => {
    const ids = [99, 5, 99, ...Array.from({ length: 30 }, (_, i) => 1000 + i)];
    const { sent } = run('https://www.airbnb.com/wishlists/1', { links: ids.map((id) => `https://www.airbnb.com/rooms/${id}?x=1`) });
    const links = sent.text.split(' ');
    expect(links).toHaveLength(20);
    expect(links.slice(0, 3).map((link: string) => link.split('/').at(-1))).toEqual(['99', '5', '1000']);
  });

  it('says so when there is nothing to add', () => {
    const { alerts, url } = run('https://www.airbnb.com/help', {});
    expect(url).toBeUndefined();
    expect(alerts[0]).toContain('Airbnb first');
  });
});
