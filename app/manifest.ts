import type { MetadataRoute } from 'next';

/** `share_target` is what puts the installed app in Android's share sheet. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: '/',
    name: 'Stay or Nay',
    short_name: 'Stay or Nay',
    description: 'Pick a place to stay with your group by swiping.',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    background_color: '#000000',
    theme_color: '#000000',
    categories: ['travel', 'lifestyle'],
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icon-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
    share_target: { action: '/add', method: 'GET', params: { title: 'title', text: 'text', url: 'url' } },
  };
}
