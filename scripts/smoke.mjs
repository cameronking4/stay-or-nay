/**
 * Plays a whole trip over HTTP against the production build: three people, three cookie jars.
 *
 *   npm run build && npm run smoke            starts its own server with a throwaway database
 *   npm run smoke -- https://your-site.app    checks one that is already running (it cleans up after itself)
 *
 * It never contacts Airbnb. Homes go in the way the bookmarklet sends them.
 */
import { spawn } from 'node:child_process';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const PORT = 3999;
const given = process.argv[2];
const base = (given ?? `http://127.0.0.1:${PORT}`).replace(/\/$/, '');

/** Someone with a browser of their own. */
function person(name) {
  let cookie = '';
  const ask = async (method, path, body, headers = {}) => {
    const response = await fetch(base + path, {
      method,
      redirect: 'manual',
      headers: { ...(cookie && { cookie }), ...(body && { 'content-type': 'application/json' }), ...headers },
      body: body && JSON.stringify(body),
    });
    const set = response.headers.getSetCookie()[0];
    if (set) cookie = set.split(';')[0];
    const text = await response.text();
    const data = response.headers.get('content-type')?.includes('json') && text ? JSON.parse(text) : text;
    return { status: response.status, data, headers: response.headers, setCookie: set };
  };
  const ok = async (...args) => {
    const answer = await ask(...args);
    assert.ok(answer.status < 300, `${name}: ${args[0]} ${args[1]} gave ${answer.status} ${JSON.stringify(answer.data)}`);
    return answer.data;
  };
  return { name, ask, ok };
}

const listing = (id, title) => ({
  text: `https://www.airbnb.com/rooms/${id}?check_in=2030-03-05&check_out=2030-03-08&adults=3`,
  page: {
    ogUrl: `https://www.airbnb.com/rooms/${id}`,
    ogTitle: 'Cabin in Pine Hollow · ★4.9 · 2 bedrooms · 3 beds · 1 bath',
    ogDescription: title,
    ogImage: 'https://a0.muscache.com/im/pictures/none.jpg',
  },
});

async function play() {
  const [ana, ben, cy] = ['Ana', 'Ben', 'Cy'].map(person);
  const step = (text) => console.log(`  ok  ${text}`);

  assert.equal((await ana.ok('GET', '/api/health')).ok, true);
  for (const path of ['/', '/demo', '/setup', '/robots.txt', '/sitemap.xml', '/for/bachelorette-trips', '/add?url=https://www.airbnb.com/rooms/1', '/manifest.webmanifest']) {
    await ana.ok('GET', path);
  }
  const swap = await ana.ask('GET', '/rooms/12345678?check_in=2030-03-05&check_out=2030-03-08');
  assert.ok([307, 308].includes(swap.status) && swap.headers.get('location').includes('/add?url='), 'the address swap should redirect');
  step('pages load');

  const started = await ana.ask('POST', '/api/trips', { text: listing(1000001, '').text });
  assert.equal(started.status, 200);
  assert.match(started.setCookie, /HttpOnly/i);
  assert.match(started.setCookie, /SameSite=lax/i);
  if (base.startsWith('https')) assert.match(started.setCookie, /Secure/i);
  const { id } = started.data;
  const trip = `/api/trips/${id}`;
  try {
    const homes = [];
    for (const [n, title] of ['Dock House', 'Ridge Cabin', 'The Loft'].entries()) {
      homes.push((await ana.ok('POST', `${trip}/homes`, listing(1000001 + n, title))).homeId);
    }
    const again = await ana.ok('POST', `${trip}/homes`, listing(1000001, 'Dock House'));
    assert.equal(again.already, true);
    assert.deepEqual([again.trip.checkIn, again.trip.checkOut, again.trip.guests], ['2030-03-05', '2030-03-08', 3]);
    step('a trip starts from a link and picks up its dates');

    assert.equal((await ben.ask('GET', trip)).data.code, 'not_member');
    const invite = await ben.ok('GET', `/t/${id}`);
    assert.ok(!invite.includes('Dock House'), 'the invite page should not list the homes');
    await ana.ok('PATCH', '/api/me', { name: 'Ana' });
    await ben.ok('POST', `${trip}/members`, { name: 'Ben' });
    await cy.ok('POST', `${trip}/members`, { name: 'Cy' });
    step('two more people join by link');

    await ben.ok('PUT', `${trip}/votes`, { homeId: homes[0], value: 2 });
    await ben.ok('PUT', `${trip}/votes`, { homeId: homes[1], value: 1 });
    const hidden = await ana.ok('GET', trip);
    assert.ok(hidden.homes.every((home) => home.votes === null), 'votes should stay hidden until you vote');
    step("nobody sees a vote before they've cast their own");

    await ana.ok('PUT', `${trip}/votes`, { homeId: homes[0], value: 3 });
    const { version } = await cy.ok('GET', trip);
    assert.equal((await cy.ask('GET', `${trip}?v=${version}`)).status, 204);
    const after = await cy.ok('PUT', `${trip}/votes`, { homeId: homes[0], value: 2 });
    const votes = after.homes.find((home) => home.id === homes[0]).votes;
    assert.deepEqual(Object.values(votes).sort(), [2, 2, 3]);
    assert.ok(after.version > version);
    step('three yeses on one home make a match, and phones hear about it');

    assert.equal((await ben.ask('PUT', `${trip}/winner`, { homeId: homes[0] })).data.code, 'not_owner');
    assert.equal((await ana.ok('PUT', `${trip}/winner`, { homeId: homes[0] })).winnerId, homes[0]);
    step('only the owner can lock it in');

    const foreign = await ben.ask('PUT', `${trip}/votes`, { homeId: homes[2], value: 1 }, { origin: 'https://evil.example' });
    assert.equal(foreign.data.code, 'wrong_origin');
    assert.equal((await ben.ask('PUT', `${trip}/votes`, { homeId: homes[2], value: 9 })).status, 400);
    assert.equal((await ana.ask('GET', '/api/trips/doesnotexist')).status, 404);
    step('bad requests are turned away');

    const { code } = await ana.ok('POST', '/api/me/device');
    const laptop = person('Laptop');
    await laptop.ok('PUT', '/api/me/device', { code });
    assert.equal((await laptop.ok('GET', trip)).me, after.members.find((member) => member.name === 'Ana').id);
    assert.equal((await person('Thief').ask('PUT', '/api/me/device', { code })).data.code, 'link_expired');
    step('a second device signs in once');

    const card = await fetch(`${base}/t/${id}/opengraph-image`).catch(() => null);
    const image = card?.headers.get('content-type') ?? '';
    assert.ok(card?.ok && image.startsWith('image/'), `the link preview image gave ${card?.status} ${image}`);
    step('the link preview draws');
  } finally {
    await ana.ask('DELETE', trip);
  }
  assert.equal((await ben.ask('GET', trip)).data.code, 'not_found');
  step('deleting the trip deletes it for everyone');
}

let server;
let folder;
try {
  if (!given) {
    folder = await mkdtemp(join(tmpdir(), 'stay-or-nay-'));
    server = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'start', '-H', '127.0.0.1', '-p', String(PORT)], {
      // No maps, so running this never asks the map server for anything.
      env: { ...process.env, DATABASE_URL: '', POSTGRES_URL: '', PGLITE_DIR: join(folder, 'db'), MAP_TILES_URL: 'off' },
      stdio: ['ignore', 'ignore', 'inherit'],
    });
    const deadline = Date.now() + 60_000;
    while (!(await fetch(`${base}/api/health`).then((r) => r.ok, () => false))) {
      if (Date.now() > deadline || server.exitCode !== null) throw new Error("The server didn't start. Did you run `npm run build`?");
      await new Promise((resolve) => setTimeout(resolve, 500));
    }
  }
  console.log(`Playing a trip on ${base}`);
  await play();
  console.log('All good.');
} catch (error) {
  console.error(error);
  process.exitCode = 1;
} finally {
  server?.kill();
  if (folder) await rm(folder, { recursive: true, force: true });
}
