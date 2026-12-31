import { readFileSync } from 'node:fs';
import type { Page } from '@playwright/test';
import { expect, test as base } from './fixtures';
import { Game } from './game';
import { portuguese } from './texts';
import { Site } from './site';

const test = base.extend<{ site: Site }>({
  // Playwright reads the first parameter for the fixtures it needs, and this one needs none.
  // eslint-disable-next-line no-empty-pattern
  site: async ({}, use) => {
    const site = new Site();
    site.publish('one');
    await site.open();
    await use(site);
    await site.remove();
  },
  baseURL: async ({ site }, use) => use(site.address),
});

test.use({ serviceWorkers: 'allow' });

/** Until the game of this name is on the device, whichever one is on the screen. */
async function isKept(page: Page, name: string): Promise<void> {
  const kept = () =>
    page.evaluate(async (file) => {
      const { active } = await navigator.serviceWorker.ready;
      // What the worker would open now. Without it, the answer comes from the network, and is not in the copy.
      const page = await (await fetch('./')).text();
      return active?.state === 'activated' && navigator.serviceWorker.controller === active && page.includes(file) && (await caches.match(file, { ignoreVary: true })) !== undefined;
    }, `assets/index-${name}.js`);
  await expect.poll(kept).toBe(true);
}

/** The browser also keeps files by itself, for ten minutes. */
async function forgetOutsideTheCopy(page: Page): Promise<void> {
  await (await page.context().newCDPSession(page)).send('Network.clearBrowserCache');
}

const isOn = (page: Page, name: string) => expect(page.locator('html')).toHaveAttribute('data-version', name);

test.describe('in Blue', () => {
  test.use({ chosenTheme: 'blue', locale: 'pt-BR' });

  test('opens and keeps a run without a network, after one visit', async ({ page, site }) => {
    const game = new Game(page, portuguese);
    await game.open();
    await isKept(page, 'one');
    await forgetOutsideTheCopy(page);
    await site.close();

    await page.close();
    const later = new Game(await page.context().newPage(), portuguese);
    const opening = later.page.waitForResponse(site.address);
    await later.openWithHeldClock();
    expect((await opening).fromServiceWorker()).toBe(true);
    const fonts = await later.page.evaluate(async () => {
      const all = [...document.fonts];
      await Promise.all(all.map((font) => font.load()));
      return all.map(({ family, status }) => `${family.replaceAll('"', '')}: ${status}`);
    });
    expect(fonts).toEqual(['Big Shoulders Display: loaded', 'Archivo Condensed: loaded', 'Archivo: loaded', 'STIX Two Constants: loaded']);
    await later.play();
    await later.playUntilThirdMistake(3);
    const { total } = await later.sum();
    await later.reload();
    await expect(later.page.locator('.menu-plate')).toContainText(portuguese.number(total));
  });
});

test('can be installed, with its name and its icons', async ({ page, site }) => {
  await new Game(page).open();
  await isKept(page, 'one');
  const devtools = await page.context().newCDPSession(page);
  const { errors, data = '' } = await devtools.send('Page.getAppManifest');
  expect(errors).toEqual([]);
  const manifest = JSON.parse(data) as { name: string; start_url: string; scope: string; icons: { src: string; sizes: string }[] };
  expect(manifest.name).toBe('CarryOne');
  expect(new URL(manifest.start_url, site.address).href).toBe(site.address);
  expect(new URL(manifest.scope, site.address).href).toBe(site.address);
  // The browser reads an id without the path of the game: it would be the same app as any other of this address.
  expect(manifest).not.toHaveProperty('id');
  for (const { src, sizes } of manifest.icons) {
    const size = await page.evaluate(async (address) => {
      const image = new Image();
      image.src = address;
      await image.decode();
      return `${image.naturalWidth}x${image.naturalHeight}`;
    }, src);
    expect(size).toBe(sizes);
  }
  const { installabilityErrors } = await devtools.send('Page.getInstallabilityErrors');
  // A window of a test is a private one, where nothing can be installed.
  expect(installabilityErrors.map(({ errorId }) => errorId).filter((id) => id !== 'in-incognito')).toEqual([]);
});

test('brings a new version in the second opening, and never into a run', async ({ page, site }) => {
  const game = new Game(page);
  await game.openWithHeldClock();
  await isKept(page, 'one');
  await game.play();
  await game.playUntilThirdMistake(3);
  const { total } = await game.sum();

  site.publish('two');
  await game.reload();
  await isOn(page, 'one');
  await game.play();
  const question = await game.question();
  await isKept(page, 'two');
  // The new one is ready, and the run goes on as it was.
  expect(await game.question()).toEqual(question);
  expect(await game.answer('right')).toBe('hit');
  await isOn(page, 'one');

  await game.reload();
  await isOn(page, 'two');
  await expect(game.record).toContainText(game.texts.number(total));
});

test('looks for a new version when an open game comes back to the screen', async ({ page, site }) => {
  await new Game(page).open();
  await isKept(page, 'one');
  site.publish('two');
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await isKept(page, 'two');
  await isOn(page, 'one');
});

test('brings the new version also when the old one is busy as it arrives', async ({ page, site }) => {
  await new Game(page).open();
  await isKept(page, 'one');
  site.publish('two');
  const state = await page.evaluate(async () => {
    const registration = await navigator.serviceWorker.ready;
    let isOver = false;
    const ask = async () => {
      while (!isOver) await (await fetch('./')).text();
    };
    const asking = Array.from({ length: 6 }, ask);
    await registration.update();
    const worker = registration.installing;
    if (worker === null) return 'nothing came';
    await new Promise<void>((resolve) => {
      worker.addEventListener('statechange', () => resolve(), { once: true });
    });
    isOver = true;
    await Promise.all(asking);
    for (let i = 0; i < 60 && worker.state !== 'activated'; i++) await new Promise((resolve) => setTimeout(resolve, 100));
    return worker.state;
  });
  expect(state).toBe('activated');
});

test('gets out of a version that shows nothing', async ({ page, site }) => {
  await new Game(page).open();
  await isKept(page, 'one');
  site.publish('bad', { isBroken: true });
  await page.reload();
  await isKept(page, 'bad');
  await page.reload();
  await isOn(page, 'bad');
  site.publish('three');
  await page.reload();
  await isKept(page, 'three');
  await page.reload();
  await isOn(page, 'three');
  await new Game(page).isReady();
});

test('keeps the version it has when the new one does not come whole', async ({ page, site }) => {
  const game = new Game(page);
  await game.open();
  await isKept(page, 'one');
  site.publish('two');
  site.damagePage();
  const refused = await page.evaluate(async () => {
    const registration = await navigator.serviceWorker.ready;
    await registration.update();
    const worker = registration.installing;
    if (worker === null) return 'nothing came';
    return new Promise<string>((resolve) => worker.addEventListener('statechange', () => resolve(worker.state)));
  });
  expect(refused).toBe('redundant');
  await site.close();
  await game.reload();
  await isOn(page, 'one');
});

test('leaves the old version when there is no room for the new one', async ({ page, site }) => {
  await new Game(page).open();
  await isKept(page, 'one');
  const devtools = await page.context().newCDPSession(page);
  await devtools.send('Storage.overrideQuotaForOrigin', { origin: new URL(site.address).origin, quotaSize: 1 });
  site.publish('two');
  await page.reload();
  await expect.poll(() => page.evaluate(async () => (await caches.keys()).filter((key) => key.includes(' game ')).length)).toBe(0);
  await page.reload();
  await isOn(page, 'two');
});

test('makes the copy again when something else erased it', async ({ page, site }) => {
  const game = new Game(page);
  await game.open();
  await isKept(page, 'one');
  await page.evaluate(async () => Promise.all((await caches.keys()).map((key) => caches.delete(key))));
  await page.reload();
  await isKept(page, 'one');
  await forgetOutsideTheCopy(page);
  await site.close();
  await game.reload();
  await isOn(page, 'one');
});

test('keeps only the version before, also after going back to an old one', async ({ page, site }) => {
  await new Game(page).open();
  await isKept(page, 'one');
  for (const name of ['two', 'one', 'three']) {
    site.publish(name);
    await page.reload();
    await isKept(page, name);
  }
  const kept = () =>
    page.evaluate(async () => {
      const games = (await caches.keys()).filter((key) => key.includes(' game '));
      const files = await Promise.all(games.map(async (key) => (await (await caches.open(key)).keys()).map(({ url }) => url)));
      return files.flat().flatMap((url) => /index-(\w+)\.js$/.exec(url)?.[1] ?? []).sort();
    });
  await expect.poll(kept).toEqual(['one', 'three']);
});

test('can be given up, with what the decision says to publish', async ({ page, site }) => {
  await new Game(page).open();
  await isKept(page, 'one');
  const [, code = ''] = /```js\n([\s\S]*?)```/.exec(readFileSync('docs/adr/0033-the-game-stays-on-the-device.md', 'utf8')) ?? [];
  site.publish('two');
  site.publishWorker(code);
  await page.reload();
  const left = () => page.evaluate(async () => (await caches.keys()).length + (await navigator.serviceWorker.getRegistrations()).length);
  await expect.poll(left).toBe(0);
});

test.describe('with music', () => {
  test.use({ hasMusic: true });

  test('keeps only the music that was heard', async ({ page, site }) => {
    const game = new Game(page);
    await game.open();
    await isKept(page, 'one');
    expect(site.asked.filter((name) => name.endsWith('.mp3'))).toEqual([]);
    const menu = page.waitForResponse(/menu-.*\.mp3$/);
    await page.keyboard.press('ArrowDown');
    await (await menu).finished();
    const kept = () => page.evaluate(async () => (await Promise.all((await caches.keys()).filter((key) => key.endsWith('music')).map(async (key) => (await (await caches.open(key)).keys()).map(({ url }) => url)))).flat().length);
    await expect.poll(kept).toBe(1);
    await site.close();
    await game.reload();
    const again = page.waitForResponse(/menu-.*\.mp3$/);
    await page.keyboard.press('ArrowDown');
    expect((await again).fromServiceWorker()).toBe(true);
  });
});
