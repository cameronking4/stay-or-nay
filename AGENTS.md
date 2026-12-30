# Working on Stay or Nay

A group picks a place to stay by swiping on Airbnb homes. Read `README.md` for what it does and how it's deployed. This file is for making changes.

## Commands

- `npm install`, then `npm run dev` for http://localhost:3000. No database or keys needed.
- `npm run check` runs types and tests. Run it before every commit.
- `npm run build && npm run smoke` plays a whole trip over HTTP with three people. Run it after touching the API, sessions or the schema.
- To try it as several people, use separate browser profiles or private windows. Each browser is one person.
- `/demo` shows every screen with made-up homes and needs no database, so it's the quickest place to look at UI changes.
- If `npm run dev` runs somewhere else than the browser, pages load but don't respond until you list the host: `DEV_HOSTS=my-machine.local npm run dev`.

## Where things are

| Path | What's there |
| --- | --- |
| `lib/trips.ts` | Every trip rule: joining, homes, votes, who sees what, the winner. Start here. |
| `lib/airbnb.ts` | Finding links in text and reading a listing's public preview |
| `lib/import-home.ts` | Which source a home comes from: the person's browser, the cache, Airbnb, or typed in |
| `lib/area.ts` | The map on a card: reads tiles, names the part of town, counts places to eat, draws SVG paths |
| `lib/areas.ts` | Keeps drawn areas in Postgres and works out what one looks like from a home |
| `lib/schema.ts` | Tables. Add a migration at the end; never edit one that has shipped |
| `lib/db.ts` | Postgres in production, PGlite in development, one interface |
| `lib/users.ts`, `lib/session.ts` | People without accounts, and signing in a second device |
| `lib/rank.ts` | What counts as a match, the shortlist order, each person's deck order |
| `lib/use-trip.ts` | The live trip in the browser: instant votes, polling |
| `app/api/` | Thin routes. They check input and call `lib/` |
| `components/trip-app.tsx` | The three tabs, and everything that opens over them |
| `components/deck.tsx`, `components/swipe-card.tsx` | The pile of cards and the gesture |
| `components/card-face.tsx` | What's on a card: photo, map, words |
| `components/area-map.tsx`, `lib/map-labels.ts` | Shows a drawn area, picks the names that fit, and pins the other homes |
| `components/home-sheet.tsx`, `components/shortlist.tsx` | A home's details, and how the group is leaning |
| `components/ui/` | Buttons, sheets, inputs, tooltips, set up the shadcn way |

## Rules that are easy to break

- **Votes stay hidden until you've voted on that home.** `view()` in `lib/trips.ts` is the only place that decides this. Never send raw votes anywhere else, and don't leak them in an error or a count.
- **Every change to a trip goes through `change()`**, which locks the trip, checks membership and bumps the version. If the version doesn't move, other phones never find out.
- **Nothing in memory between requests.** Vercel runs many copies of the server. Counters, caches and locks live in Postgres.
- **Only fetch from the hosts `lib/airbnb.ts` allows**, one page per pasted link, with our own user agent. Don't add proxies, logins, private endpoints or anything that gets around a block.
- **Don't cache what a browser sends.** Facts from the bookmarklet are used for that trip only.
- **Assume pasted text is hostile.** Anyone can post 40 KB of `)` at the parser. Keep regular expressions free of overlapping repeats; `tests/airbnb.test.ts` times the worst cases.
- **Two identities are only merged when the person was asked** (`redeemDeviceLink`). A link can be sent to someone as a trick.
- **A card being dragged is written to directly**, not through React state. Keep re-renders out of the drag.
- **A card you let go of flies first, and React catches up.** `toss` starts the animation, and everything else waits in `afterPaint`. `CardFace` doesn't render again when the pile moves up, so keep its props steady: pass ids and booleans, not new objects. Check a change here with the CPU slowed down 4x in dev tools.
- **A card is three tiles that swap by class.** The photo and the map trade `.big` and `.small`, and `app/globals.css` does the moving. Sizes follow the card through container queries, so check a small phone (320x568), a phone on its side, a short laptop window (1280x620) and a tall one.
- **Ask for map tiles only when a home is added or first seen**, four at a time at most, through `lib/area.ts`. After changing how maps are drawn, raise `DRAWING` there and run `node scripts/demo-areas.mjs`. Keep the OpenStreetMap credit on the big map.
- Photos load from Airbnb with `referrerPolicy="no-referrer"` and `photo(url, width)`. Don't put them through `next/image`; that would copy them.

## Style

- Look: near black and white, one orange (`brand`) used for yes votes and matches. True black in dark mode. Google Sans. Check light and dark, a phone at 390px and a laptop.
- Words: plain and short, sentence case, no exclamation marks, no em dashes. Error messages say what to do next.
- Code: small functions, comments only for why. Reuse `components/ui` before adding a dependency.
- Tests use made-up listings. Don't commit real listing data, photos or anyone's trip.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
