export type FaqItem = { question: string; answer: string };

export type UseCase = {
  slug: string;
  label: string;
  metaTitle: string;
  metaDescription: string;
  heading: string;
  lead: string;
  defaultTripName: string;
  highlights: { title: string; body: string }[];
  faqs: FaqItem[];
};

export const LANDING_FAQS: FaqItem[] = [
  {
    question: 'How do you vote on Airbnb listings with friends?',
    answer:
      'Paste one or more Airbnb links to start a trip, then share the invite link in your group chat. Everyone opens it on their phone, swipes through the homes with neighborhood maps, and matches show up as soon as the whole group agrees.',
  },
  {
    question: 'Does everyone need an account to vote?',
    answer:
      'No. Nobody creates a password or downloads an app. Each person opens the trip link, types a first name, and starts swiping right away.',
  },
  {
    question: 'How does blind voting work?',
    answer:
      'Other people’s votes on a home stay hidden until you cast your own. That way the loudest voice in the group chat never sways the rest of the group.',
  },
  {
    question: 'Can you import an entire Airbnb wishlist?',
    answer:
      'Yes. On a laptop, drag the bookmark from the setup page to your bookmarks bar and click it on any Airbnb wishlist or search page to pull in up to 20 homes at once. You can also swap airbnb.com for our address on any single listing.',
  },
];

export const USE_CASES: UseCase[] = [
  {
    slug: 'bachelorette-trips',
    label: 'Bachelorette trips',
    metaTitle: 'Bachelorette Airbnb voting for your whole group',
    metaDescription:
      'Stop losing Airbnb links in a 10-person bachelorette group chat. Drop in your favorite houses, vote blindly with neighborhood maps, and lock in the stay everyone loves.',
    heading: 'Pick the bachelorette house without 200 group chat texts',
    lead: 'Drop in every Airbnb link the bridal party sent, share one link, and let everyone swipe on their own until you match on the winner.',
    defaultTripName: 'Bachelorette trip',
    highlights: [
      {
        title: 'Blind votes keep the peace',
        body: 'Nobody sees who loved or hated a house until they swipe on it themselves, so every bridesmaid gets an honest say.',
      },
      {
        title: 'Neighborhood maps on every card',
        body: 'See the part of town and how many restaurants and bars are within a ten minute walk before you book.',
      },
      {
        title: 'Zero sign-ups for a big group',
        body: 'Works for 10 or 15 people straight from iMessage or WhatsApp. Type a first name and swipe.',
      },
    ],
    faqs: [
      {
        question: 'How many bridesmaids can join one bachelorette trip?',
        answer: 'Up to 16 people can join a single trip link and vote on up to 40 Airbnb homes, all free and with no accounts.',
      },
      {
        question: 'Can everyone add their own Airbnb finds?',
        answer: 'Yes. Anyone with the trip link can paste links, share from the Airbnb app, or import a wishlist so the planner does not have to do all the work.',
      },
      {
        question: 'How do we finalize the winning house?',
        answer: 'Homes everyone said yes to rise to the top of the shortlist, with top picks highlighted. The organizer locks in the winner and opens the Airbnb booking link with your trip dates filled in.',
      },
    ],
  },
  {
    slug: 'ski-trips',
    label: 'Ski trips',
    metaTitle: 'Pick a ski cabin with friends by swiping',
    metaDescription:
      'Compare ski-in cabins and mountain Airbnbs with your crew. Vote blindly with map pins and walking distance to town, then book the unanimous favorite.',
    heading: 'Find the ski cabin your whole crew agrees on',
    lead: 'Paste mountain cabin links once, compare where each house sits on the map, and swipe until everyone locks in the same stay.',
    defaultTripName: 'Ski trip',
    highlights: [
      {
        title: 'Compare every cabin on one map',
        body: 'Tap the map on any card to trade places with the photo and see where all the other cabins in your trip sit nearby.',
      },
      {
        title: 'Track beds, baths and headcount',
        body: 'Every card pulls bedroom, bed, bath and guest counts from the listing so nobody books a place that is two beds short.',
      },
      {
        title: 'Fast for busy friend groups',
        body: 'Drop the link in the chat on Tuesday and have a unanimous cabin ready to book before rates jump for the weekend.',
      },
    ],
    faqs: [
      {
        question: 'Does Stay or Nay keep our ski dates in the booking link?',
        answer: 'Yes. If your first pasted Airbnb link includes check-in, check-out, or guest counts, Stay or Nay saves them for the trip and carries them straight back to Airbnb when you book.',
      },
      {
        question: 'Can we mark a favorite cabin when we like several?',
        answer: 'Each person gets one top pick star. When two or more cabins match, the shortlist ranks homes with the most stars first.',
      },
      {
        question: 'What if someone backs out of the ski trip?',
        answer: 'The trip organizer can remove a member at any time. Their votes clear immediately so matches reflect the people actually going.',
      },
    ],
  },
  {
    slug: 'family-reunions',
    label: 'Family reunions',
    metaTitle: 'Family reunion vacation rental poll without accounts',
    metaDescription:
      'Pick a family reunion Airbnb across households without spreadsheets or logins. Share one link so parents, siblings, and cousins can swipe yes or no.',
    heading: 'Agree on a family reunion house without a spreadsheet',
    lead: 'Share one link that works for parents, siblings, and cousins with zero accounts. Everyone swipes on their own phone and you see what works for the whole family.',
    defaultTripName: 'Family reunion',
    highlights: [
      {
        title: 'Simple enough for every generation',
        body: 'No passwords, no app store install, and no cluttered dashboard. Open the link, type your name, and tap yes or no.',
      },
      {
        title: 'Add notes for each household',
        body: 'Leave a quick note on any home for ground-floor bedrooms, kid-friendly yards, or parking details so everyone sees the context.',
      },
      {
        title: 'No more endless reply-all threads',
        body: 'Instead of losing opinions across email and text, the shortlist groups unanimous matches, close contenders, and passes cleanly.',
      },
    ],
    faqs: [
      {
        question: 'Do older relatives need to install an app?',
        answer: 'No. Stay or Nay opens right in Safari or Chrome on any phone, tablet, or computer. Tapping the buttons works just as well as swiping.',
      },
      {
        question: 'Can one household vote together on one device?',
        answer: 'Yes. Each household can join under one name like "The Patels" if you prefer one vote per family instead of per person.',
      },
      {
        question: 'Can we change our vote later?',
        answer: 'Yes. On the shortlist tab you can flip a pass into a yes or drop a home anytime until the organizer locks in the final stay.',
      },
    ],
  },
  {
    slug: 'airbnb-wishlists',
    label: 'Airbnb wishlists',
    metaTitle: 'Vote on an Airbnb wishlist with friends',
    metaDescription:
      'Turn any Airbnb wishlist into a blind group swipe deck in seconds. Import up to 20 homes at once, send one invite link, and find your unanimous match.',
    heading: 'Turn your Airbnb wishlist into a group vote in seconds',
    lead: 'Airbnb wishlists are great for saving homes, not deciding as a group. Pull your wishlist into Stay or Nay and let everyone swipe blindly until you match.',
    defaultTripName: 'Group trip',
    highlights: [
      {
        title: 'Import up to 20 listings in one click',
        body: 'Use the bookmark from the setup page on any Airbnb wishlist or search page to bring every home into a trip at once.',
      },
      {
        title: 'Honest votes instead of awkward comments',
        body: 'Airbnb wishlist notes show everyone’s opinion right away. Stay or Nay hides votes until you swipe so nobody feels pressured.',
      },
      {
        title: 'Swap the address on any single home',
        body: 'Replace airbnb.com with stay-or-nay.vercel.app in any listing URL to drop that home straight into your trip.',
      },
    ],
    faqs: [
      {
        question: 'How do I import an Airbnb wishlist?',
        answer: 'Open the setup page on a laptop, drag the "Add to Stay or Nay" button to your bookmarks bar, open your Airbnb wishlist, and click the bookmark.',
      },
      {
        question: 'Do I have to log into Airbnb inside Stay or Nay?',
        answer: 'No. Stay or Nay never asks for your Airbnb login. The bookmark reads the open page in your own browser and sends only the listings you choose into your trip.',
      },
      {
        question: 'Does it work on phones too?',
        answer: 'Yes. On iPhone you can paste links or use the share sheet shortcut, and on Android you can share straight from the Airbnb app into Stay or Nay.',
      },
    ],
  },
];

export function getUseCase(slug: string): UseCase | undefined {
  return USE_CASES.find((item) => item.slug === slug);
}
