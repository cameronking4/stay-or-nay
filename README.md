# Stay or Nay

Pick a place to stay with your group by swiping. Drop in homes from Airbnb, send one link, and everyone swipes on their own phone. When the whole group says yes to the same place, it's a match.

![Start from an Airbnb link, swipe, see where it is, and match](docs/overview.jpg)

![The same card on a laptop, in dark mode](docs/laptop.jpg)

- **Starts from a link.** Paste one from Airbnb and you have a trip, named after the area, with the dates already in it.
- **Where it is, on every card.** The part of town in big type, a map with a pin, and how much there is to eat in walking distance. Tap the map and it trades places with the photo, with the trip's other homes on it.
- **Share straight from Airbnb.** On Android the installed app shows up in the share sheet. On iPhone it's copy and paste, or a shortcut in the share sheet. On a laptop there's a bookmark that also brings in a whole wishlist.
- **Any group size, no accounts.** People open the link, type a name and swipe. Anyone can add homes.
- **Honest votes.** You can't see how others voted on a home until you've voted on it.
- **Live.** Matches, new homes and new people show up on everyone's phone within a few seconds.

## Run it

```bash
npm install
npm run dev
```

Open http://localhost:3000. There's no database to set up: development uses [PGlite](https://pglite.dev), which is Postgres in a folder (`.data/`). Delete the folder to start over.

| Command | What it does |
| --- | --- |
| `npm run check` | Types and tests |
| `npm run build` | Production build |
| `npm run smoke` | Starts the production build and plays a whole trip with three people |
| `npm run smoke -- https://your-site.app` | The same, against a site that's already live |

To try it on your phone while you work, let the phone in: `DEV_HOSTS=192.168.1.20 npm run dev`, with your computer's address, then open that address on port 3000.

## Put it on Vercel

1. Go to [vercel.com/new](https://vercel.com/new), import this repo and deploy. No settings to change. The landing page and the demo work right away.
2. In the project, open **Storage**, create a **Neon** Postgres database and connect it. That sets `DATABASE_URL`. Pick the same region as your functions, which is Washington, D.C. unless you changed it.
3. Redeploy. The tables create themselves on the first request.
4. Open `/api/health`. It should say `"database": "connected"`.
5. **Paste an Airbnb link.** This is the one thing that can't be checked from a laptop: whether Airbnb answers requests from Vercel. If it doesn't, the app asks for a name and the part of town, and shows Airbnb's own card in place of the photos and the map. That card loads in each person's browser. The laptop bookmark works either way because it reads the page you have open.

Send people the production address. Vercel puts preview deployments behind a login by default, so invites from a preview won't open for your friends.

### Settings

All optional except the database. See [.env.example](.env.example).

| Variable | For |
| --- | --- |
| `DATABASE_URL` | Postgres. `POSTGRES_URL` works too. Required in production. |
| `NEXT_PUBLIC_SITE_URL` | The site's address in link previews. Vercel fills this in by itself. |
| `NEXT_PUBLIC_SHORTCUT_URL` | An iCloud link to the iPhone shortcut, so people get one button on `/setup`. Make the shortcut once by following that page, then share it to get the link. |
| `PGLITE_DIR` | Self-hosting without Postgres. A folder that survives restarts. Not for Vercel. |
| `MAP_TILES_URL` | Another source for map tiles, in the OpenMapTiles format. `off` turns maps off. |

## How it works

Next.js on Vercel functions, Postgres for everything, and nothing held in memory between requests.

- **Who you are** is a random token in an HttpOnly cookie. The database stores its hash. "Use another device" makes a one-time link that signs in your laptop as you. If that browser already has trips, it asks before joining the two, so nobody can take your trips by sending you a link.
- **Trips** open for anyone who knows the link, so ids are long and random. Before you join you only see who invited you, how many homes there are, and up to three photos.
- **Live updates** are a small question every 2.5 seconds: has the version changed? Almost always the answer is an empty 204. It slows down when nothing happens and stops when the tab is hidden. That's one indexed query and no sockets, which suits serverless. If a trip ever outgrows it, `lib/use-trip.ts` is the only file that knows.
- **Votes** show up at once on your phone and are sent in the background. If you lose signal, or close the page too soon, they wait on your phone and go out next time.

### Maps

The map on a card is drawn here, not embedded. When a home is added, the server reads about a dozen vector tiles from [OpenFreeMap](https://openfreemap.org), which serves OpenStreetMap data for free and without a key. From those it names the part of town, counts places to eat within a ten minute walk, and turns the rest into a few SVG paths. That's 5 to 50 KB per home, less than a photo. It follows light and dark, and the people swiping never talk to a map company.

A spot is drawn once and kept in Postgres. If OpenFreeMap doesn't answer, the home still goes on the list and its card asks again later. OpenFreeMap comes with no promises about uptime. If the app gets busy, support them, or point `MAP_TILES_URL` at your own copy.

Airbnb only gives a rough location before you book, so the pin can be a block or two off. The names come from OpenStreetMap too, so now and then a home on the edge of two neighborhoods gets the other one.

### Airbnb

There's no public Airbnb API for this. When someone pastes a link, the server reads that one page's link preview, the same title, photos and structured data a chat app shows. It says who it is in the user agent, asks once a week at most per listing, and takes no for an answer: no proxies, no browser tricks. Photos load straight from Airbnb and aren't copied.

Airbnb's terms restrict automated access. This is fine for planning trips with friends, but before turning it into a business, talk to them.

## Ideas for next

- A small iOS app with a share extension, so iPhones skip the shortcut
- Pick a spot that matters, like a venue or a trailhead, and show how far each home is from it
- A one-line take on each home, written by a model from the listing
- A nudge when everyone has finished, by web push

## Credits

Map data © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors, in the [OpenMapTiles](https://openmaptiles.org) format, served by [OpenFreeMap](https://openfreemap.org).

This project isn't affiliated with Airbnb. The homes in the demo are made up and their photos are generated. The places they're in are real.
