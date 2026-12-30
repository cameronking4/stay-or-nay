import type { FaqItem } from './use-cases';

export const SEO_TITLE = 'Stay or Nay | Pick an Airbnb with your group by swiping';
export const SEO_DESCRIPTION =
  'Pick an Airbnb with your group by swiping. Drop in listing links, compare neighborhood maps, vote blindly with no accounts, and lock in a unanimous stay.';

export function webAppJsonLd(baseUrl: URL) {
  const url = baseUrl.toString().replace(/\/$/, '');
  return {
    '@context': 'https://schema.org',
    '@type': 'WebApplication',
    name: 'Stay or Nay',
    url,
    description: SEO_DESCRIPTION,
    applicationCategory: 'TravelApplication',
    operatingSystem: 'Web, iOS, Android',
    isAccessibleForFree: true,
    offers: {
      '@type': 'Offer',
      price: '0',
      priceCurrency: 'USD',
    },
    featureList: [
      'Blind group voting on Airbnb listings',
      'Neighborhood SVG maps with walking dining counts',
      'No accounts or sign-ups required',
      'Bulk Airbnb wishlist import and URL address swap',
      'Live group shortlist and unanimous match alerts',
    ],
  };
}

export function faqJsonLd(items: FaqItem[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: items.map((item) => ({
      '@type': 'Question',
      name: item.question,
      acceptedAnswer: {
        '@type': 'Answer',
        text: item.answer,
      },
    })),
  };
}
