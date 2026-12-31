import { expect, test } from './fixtures';
import { Game } from './game';
import { portuguese } from './texts';

test('keeps the language, the record and the sound choice after a reload', async ({ page }) => {
  const game = new Game(page);
  await game.openWithHeldClock();
  await game.openSettings('audio');
  await expect(game.setting('sound.label')).toBeChecked();
  await game.openSettings('language');
  await game.setting('language.label').press('ArrowRight');
  const inPortuguese = game.in(portuguese);
  await expect(inPortuguese.setting('language.label')).toHaveAttribute('aria-valuetext', portuguese.text('language.name'));
  await inPortuguese.openSettings('audio');
  await inPortuguese.set('sound.label', false);
  await inPortuguese.goTo('again');
  await expect(game.record).toHaveText(portuguese.text('start.noRecord'));

  await inPortuguese.play();
  await inPortuguese.playUntilThirdMistake(2);
  const { total } = await inPortuguese.sum();

  await inPortuguese.reload();
  await expect(game.playButton).toHaveAccessibleName(portuguese.text('menu.again'));
  expect(await game.recordTotal()).toBe(total);
  await inPortuguese.openSettings('audio');
  await expect(inPortuguese.setting('sound.label')).not.toBeChecked();
});

test('opens with the page of the last theme, before the game loads', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('carry-one.page', 'light #fdf6e9'));
  // The game never comes, so this is the page while it loads.
  await page.route('**/*.js', (route) => route.fulfill({ contentType: 'text/javascript', body: '' }));
  await page.goto('');
  await expect(page.locator('#root')).toBeEmpty();
  await expect(page.locator('html')).toHaveCSS('background-color', 'rgb(253, 246, 233)');
  await expect(page.locator('html')).toHaveCSS('color-scheme', 'light');
});

test('opens with Mix, and lets the person choose the other theme of the game', async ({ page }) => {
  const game = new Game(page);
  await game.open();
  await game.openSettings('image');
  expect(await game.offers('theme.label')).toEqual(['Mix', 'Blue']);
});

test('keeps a run whose page closes under the last feedback', async ({ page }) => {
  const game = new Game(page);
  await game.openWithHeldClock();
  await game.play();
  await game.answer('right');
  const points = await game.points();
  for (let i = 0; i < 3; i++) await game.answer('wrong');
  // The clock is held, so the result never comes.
  await expect(game.run).toHaveAttribute('data-moment', 'miss');
  await expect.poll(() => page.evaluate(countRuns)).toBe(1);

  await game.reload();
  expect(await game.recordTotal()).toBe(points);
});

test('stores the day when the run started, even when it ends on another', async ({ page }) => {
  const game = new Game(page);
  await game.openWithHeldClock();
  const started = await page.evaluate(localDay);
  await game.play();
  await game.answer('right');
  await game.question();
  await page.clock.fastForward('24:00:00');
  for (let i = 0; i < 3; i++) await game.answer('wrong');
  await expect.poll(() => page.evaluate(countRuns)).toBe(1);
  expect(await page.evaluate(localDay)).toBe(started + 1);
  expect(await page.evaluate(daysOfRuns)).toEqual([started]);
});

test('says to reload when a newer game has made the database', async ({ page }) => {
  await page.route('**/empty.html', (route) => route.fulfill({ contentType: 'text/html', body: '' }));
  await page.goto('empty.html');
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        const opening = indexedDB.open('carry-one', 99);
        opening.onsuccess = () => {
          opening.result.close();
          resolve();
        };
      }),
  );
  const { text } = new Game(page).texts;
  await page.goto('');
  await expect(page.getByRole('alert')).toContainText(`${text('start.recordFailed')} ${text('storage.outdated')}`);
});

test('celebrates a new record and compares every run with the one before it', async ({ page }) => {
  const game = new Game(page);
  const { text } = game.texts;
  await game.openWithHeldClock();
  await expect(game.record).toHaveText(text('start.noRecord'));

  await game.play();
  await game.playUntilThirdMistake(2);
  const first = await game.sum();
  await expect(game.standing).toHaveText(text('result.firstRecord'));

  await game.play();
  await game.playUntilThirdMistake(1);
  const lower = await game.sum();
  await expect(game.standing).toHaveText(
    text('result.belowRecord', { record: first.total, missing: first.total - lower.total }),
  );

  await game.play();
  await game.playUntilThirdMistake(4);
  const higher = await game.sum();
  expect(higher.total).toBeGreaterThan(first.total);
  await expect(game.standing).toContainText(text('result.newRecord'));
  await expect(game.standing).toContainText(text('result.previousRecord', { record: first.total }));

  await game.goToStart();
  expect(await game.recordTotal()).toBe(higher.total);
});

test('makes no record of a run left in the middle', async ({ page }) => {
  const game = new Game(page);
  const { text } = game.texts;
  await game.openWithHeldClock();
  await game.play();
  await game.playUntilThirdMistake(1);
  const { total } = await game.sum();

  await game.play();
  for (let i = 0; i < 4; i++) await game.answer('right');
  await game.question();
  await game.leave();
  expect((await game.sum()).total).toBeGreaterThan(total);
  await expect(game.result.getByRole('heading')).toHaveText(text('result.left'));
  await expect(game.standing).toHaveText(text('result.leftRecord'));

  await game.goToStart();
  expect(await game.recordTotal()).toBe(total);
  await game.reload();
  expect(await game.recordTotal()).toBe(total);
});

test('takes the record to another device in a file, and refuses a broken one in words', async ({ page, otherDevice }) => {
  const game = new Game(page);
  await game.openWithHeldClock();
  await game.play();
  await game.playUntilThirdMistake(2);
  const { total } = await game.sum();
  await game.goToStart();
  const download = page.waitForEvent('download');
  await game.export();
  expect((await download).suggestedFilename()).toMatch(/\.carryone\.json$/);
  const file = await (await download).path();
  await expect(game.report).toHaveText(game.texts.text('history.exported'));

  const other = new Game(otherDevice);
  const { text } = other.texts;
  await other.open();
  await other.import({ name: 'broken.json', mimeType: 'application/json', buffer: Buffer.from('{"schema": 1, "runs": [') });
  await expect(other.report).toHaveText(`${text('history.importFailed')} ${text('history.notJson')}`);
  await other.goTo('again');
  await expect(other.record).toHaveText(text('start.noRecord'));

  await other.import(file);
  // Chromium without a window never promises to keep the data.
  await expect(other.report).toHaveText(`${text('history.added', { count: 1 })} ${text('storage.mayLose')}`);
  await other.goTo('again');
  await expect(other.record).toContainText(text('start.record'));
  expect(await other.recordTotal()).toBe(total);
});

test('opens the database of the game from before the Training, and keeps its record', async ({ page }) => {
  const game = new Game(page);
  await game.openWithHeldClock();
  await game.play();
  await game.playUntilThirdMistake(2);
  const { total } = await game.sum();
  // A page of the same origin without the game, so nothing opens the database in between.
  await page.route('**/empty.html', (route) => route.fulfill({ contentType: 'text/html', body: '' }));
  await page.goto('empty.html');
  await page.evaluate(remakeAsVersion1);
  expect(await page.evaluate(storesOf)).toEqual({ version: 1, stores: ['runs'] });

  await game.open();
  await expect(game.record).toContainText(game.texts.text('start.record'));
  expect(await game.recordTotal()).toBe(total);
  expect(await page.evaluate(storesOf)).toEqual({ version: 4, stores: ['runs', 'training'] });
  await game.play();
  await game.playUntilThirdMistake(0);
  await expect.poll(() => page.evaluate(countRuns)).toBe(2);
});

/** Runs in the page. Puts the stored runs in a database made as version 1 made it. */
async function remakeAsVersion1(): Promise<void> {
  const done = <T>(request: IDBRequest<T>) =>
    new Promise<T>((resolve, reject) => {
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(new Error(request.error?.message));
    });
  const now = await done(indexedDB.open('carry-one'));
  const runs = await done<unknown[]>(now.transaction('runs').objectStore('runs').getAll());
  now.close();
  await done(indexedDB.deleteDatabase('carry-one'));
  const opening = indexedDB.open('carry-one', 1);
  opening.onupgradeneeded = () => {
    const rules = ['scenario.id', 'scenario.version', 'scenario.fingerprint', 'engineVersion', 'total'];
    const store = opening.result.createObjectStore('runs', { keyPath: 'id' });
    store.createIndex('by_rules_and_total', rules.map((field) => `result.${field}`));
    for (const run of runs as object[]) {
      // Version 1 did not know the day.
      Reflect.deleteProperty(run, 'day');
      store.add(run);
    }
  };
  (await done(opening)).close();
}

/** Runs in the page. Counts the days as the game does. */
function localDay(): number {
  const now = new Date();
  return Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86_400_000;
}

/** Runs in the page. */
function daysOfRuns(): Promise<unknown[]> {
  return new Promise((resolve) => {
    const opening = indexedDB.open('carry-one');
    opening.onsuccess = () => {
      const reading = opening.result.transaction('runs').objectStore('runs').getAll();
      reading.onsuccess = () => {
        opening.result.close();
        resolve((reading.result as { day: unknown }[]).map(({ day }) => day));
      };
    };
  });
}

/** Runs in the page. Opens the database as it is, without upgrading it. */
function storesOf(): Promise<{ version: number; stores: string[] }> {
  return new Promise((resolve, reject) => {
    const opening = indexedDB.open('carry-one');
    opening.onerror = () => reject(new Error('The storage does not open'));
    opening.onsuccess = () => {
      const { version, objectStoreNames } = opening.result;
      opening.result.close();
      resolve({ version, stores: [...objectStoreNames] });
    };
  });
}

/** Runs in the page, and reads what is really stored. */
function countRuns(): Promise<number> {
  return new Promise((resolve, reject) => {
    const opening = indexedDB.open('carry-one');
    opening.onerror = () => reject(new Error('The storage does not open'));
    opening.onsuccess = () => {
      const counting = opening.result.transaction('runs').objectStore('runs').count();
      counting.onsuccess = () => {
        opening.result.close();
        resolve(counting.result);
      };
    };
  });
}
