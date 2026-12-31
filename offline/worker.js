/*
 * Runs apart from the page, and gives it the game without a network: docs/adr/0033. `build.ts` puts the
 * names of the files here. It never touches the runs, which are in IndexedDB.
 */
const version = '__VERSION__';
/** The whole game, except the music. Each one with what proves that it is of this version. */
const files = __FILES__;
/** Heavy, so each one is kept once it has been heard. The names change with the content. */
const music = __MUSIC__;

const prefix = `carry-one ${self.registration.scope} `;
const gameName = `${prefix}game ${version}`;
const musicName = `${prefix}music`;
/** Which versions ran here, the last one first. */
const historyName = `${prefix}history`;
const at = (name) => new URL(name, self.registration.scope).href;

self.addEventListener('install', (event) => {
  const installed = install();
  event.waitUntil(installed);
  // Not part of the install, which has to end before this one can take over.
  installed.then(takeOver, () => {});
});
self.addEventListener('activate', (event) => event.waitUntil(activate()));
self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const { origin, pathname } = new URL(request.url);
  const address = origin + pathname;
  const answer = answerTo(address);
  // With a broken storage, the game still opens from the network.
  if (answer !== null) event.respondWith(answer(event).catch(() => fetch(request)));
});

function answerTo(address) {
  if (address === at('') || address === at('index.html')) return page;
  if (music.some((name) => address === at(name))) return heard;
  return address.startsWith(at('assets/')) || files.some(({ name }) => address === at(name)) ? stored : null;
}

async function install() {
  try {
    await fill();
  } catch (error) {
    if (error.name !== 'QuotaExceededError') throw error;
    // The music goes first. It comes back when it is heard.
    await caches.delete(musicName);
    try {
      await fill();
    } catch (again) {
      // Without room for the new version, the one before would open forever: from here on, it is the network.
      for (const name of await gameNames()) await caches.delete(name);
      throw again;
    }
  }
  // The open page already has its code, so it goes on as it is, and the next one that opens is the new one.
  await self.skipWaiting();
}

/**
 * The browser can forget the first `skipWaiting` when the version before is answering the page at that
 * moment. The new one would then wait until every page closes, and a reload would open the old one.
 */
async function takeOver() {
  for (let i = 0; i < 20; i++) {
    await new Promise((resolve) => setTimeout(resolve, 250));
    if (self.registration.waiting === null && self.registration.installing === null) return;
    await self.skipWaiting();
  }
}

/** All or nothing: a file that is missing or of another version leaves the game that was here. */
async function fill() {
  const cache = await caches.open(gameName);
  try {
    await cache.addAll(files.map(({ name, integrity }) => new Request(at(name), { integrity, cache: 'no-cache' })));
  } catch (error) {
    await caches.delete(gameName);
    throw error;
  }
}

/** The version before stays, with its music, for a page of it that is still open. */
async function activate() {
  const history = await caches.open(historyName);
  const before = (await (await history.match(at('')))?.json()) ?? [];
  const kept = [{ game: gameName, music }, ...before.filter(({ game }) => game !== gameName)].slice(0, 2);
  // Without space, the next version only cleans more than it should.
  await history.put(at(''), Response.json(kept)).catch(() => {});
  for (const name of await gameNames()) if (!kept.some(({ game }) => game === name)) await caches.delete(name);
  const tracks = kept.flatMap((version) => version.music.map(at));
  const cache = await caches.open(musicName);
  for (const request of await cache.keys()) if (!tracks.includes(request.url)) await cache.delete(request);
  await self.clients.claim();
}

const gameNames = async () => (await caches.keys()).filter((name) => name.startsWith(`${prefix}game `));

/** From the device first, so a slow network does not delay the start. */
async function page(event) {
  const kept = await (await caches.open(gameName)).match(at('index.html'));
  if (kept !== undefined) return kept;
  // The browser, or another page of the same address, may have erased it.
  event.waitUntil(fill().catch(() => {}));
  return fetch(event.request);
}

/** Of any version: the names change with the content. */
async function stored({ request }) {
  return (await (await caches.open(gameName)).match(request, matching)) ?? (await caches.match(request, matching)) ?? fetch(request);
}

async function heard(event) {
  const { request } = event;
  const cache = await caches.open(musicName);
  const kept = await cache.match(request, matching);
  if (kept !== undefined) return kept;
  const response = await fetch(request);
  // Without space, or when the person leaves the screen halfway, it is only asked for again.
  if (response.status === 200) event.waitUntil(cache.put(request, response.clone()).catch(() => {}));
  return response;
}

const matching = { ignoreSearch: true, ignoreVary: true };
