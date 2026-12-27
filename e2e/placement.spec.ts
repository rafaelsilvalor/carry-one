import type { Locator, Page } from '@playwright/test';
import type { KnownProgress } from '../src/storage/training';
import type { Translator } from '../src/ui/i18n/translator';
import { expect, test } from './fixtures';
import { Game } from './game';
import { brokenTexts, freeAxeFromHeldClock, seriousProblems } from './inspect';
import { english, longTexts, portuguese } from './texts';

const address = 'e2e/placement/';

/** The placement test alone, on a page that the build does not have. */
class PlacementTest extends Game {
  readonly intro: Locator = this.page.locator('.placement-intro');
  readonly end: Locator = this.page.locator('.placement-end');
  readonly status: Locator = this.page.getByRole('status');

  override async isReady(): Promise<void> {
    await expect(this.playButton).toBeFocused();
  }

  override async play(): Promise<void> {
    await super.play();
    // For a moment, the keys ignore a tap: it could be the second one on the button to start.
    if (this.isClockHeld) await this.wait(1000);
  }

  async giveLevel(...hits: boolean[]): Promise<void> {
    for (const isHit of hits) expect(await this.answer(isHit ? 'right' : 'wrong')).toBe(isHit ? 'hit' : 'miss');
  }

  override async isEnded(): Promise<void> {
    await this.until(this.end);
    if (this.isClockHeld) await this.wait(100);
    await expect(this.status).not.toBeEmpty();
  }

  /** Leaves from a question, with the keyboard. */
  override async leave(): Promise<void> {
    await this.question();
    await this.page.keyboard.press('Escape');
    await expect(this.page.getByRole('dialog')).toBeVisible();
    await this.page.keyboard.press('Tab');
    await this.page.keyboard.press('Enter');
    await this.isEnded();
  }
}

/** What the Training would start with, on the page that is open. */
async function progressOn(page: Page): Promise<KnownProgress> {
  const output = page.locator('output');
  await expect(output).not.toBeEmpty();
  return JSON.parse((await output.textContent()) ?? '') as KnownProgress;
}

const pass = [true, true, true, true, true];
const fail = [true, false, false, true, false];

test('finds where the Training starts with the keyboard only, and keeps it', async ({ page }) => {
  const game = new PlacementTest(page);
  await game.openWithHeldClock(address);
  await game.play();
  await game.giveLevel(true);
  for (let i = 0; i < 4; i++) {
    await game.question();
    await game.wait(2000);
    await game.answer('right');
  }
  await game.giveLevel(true, false, true, true, true);
  await game.giveLevel(...fail);
  await game.isEnded();

  await expect(game.end.getByRole('heading', { level: 1 })).toHaveText(
    `${english.text('placement.startsAt')} ${english.text('skill.mul_table_2_5')}`,
  );
  await expect(game.end).toContainText(english.text('placement.stopped', { hitsToPass: 4, questions: 5 }));
  await expect(game.end.locator('dt')).toHaveText(
    (['skill.add_1d', 'skill.sub_1d', 'skill.mul_table_2_5'] as const).map((key) => english.text(key)),
  );
  await expect(game.end.locator('dd .sr-only').first()).toHaveText(/^1\.[89] s$/);
  await expect(game.end.locator('dd .sr-only').last()).toHaveText('3 s');

  await game.wait(1000);
  await page.keyboard.press('Enter');
  const { progress, hasStarted } = await progressOn(page);
  expect(hasStarted).toBe(true);
  expect(progress).toMatchObject({ level: 'mul_table_2_5', counting: [], mastered: [] });
  expect(Object.keys(progress.targetTimes)).toEqual(['add_1d', 'sub_1d']);
  // The first answer took 1 s. 90% of a time from 2 s to 2.1 s, because the clock goes in steps of 100 ms.
  expect(progress.targetTimes.add_1d).toBeGreaterThanOrEqual(1800);
  expect(progress.targetTimes.add_1d).toBeLessThanOrEqual(1890);
  expect(progress.reviews.queue.map(({ skillTag }) => skillTag)).toEqual(['sub_1d', 'mul_table_2_5']);
});

test('keeps what was measured when the tab closes in the middle', async ({ page, context }) => {
  const game = new PlacementTest(page);
  await game.openWithHeldClock(address);
  await game.play();
  await game.giveLevel(...pass);
  // Under the feedback of a mistake in the second level.
  await game.giveLevel(false);
  await expect.poll(() => page.evaluate(storedAnswers)).toBe(6);
  await page.close();

  const later = await context.newPage();
  await later.goto(`${address}?progress`);
  const { progress } = await progressOn(later);
  expect(progress.level).toBe('sub_1d');
  expect(Object.keys(progress.targetTimes)).toEqual(['add_1d']);
  expect(progress.reviews.queue.map(({ skillTag }) => skillTag)).toEqual(['sub_1d']);
});

test('leaves in the middle and starts from there', async ({ page }) => {
  const game = new PlacementTest(page);
  await game.openWithHeldClock(address);
  await game.play();
  await game.giveLevel(...pass, true, true);
  await game.leave();
  await expect(game.end).toContainText(english.text('placement.left'));
  await expect(game.end.getByRole('heading', { level: 1 })).toContainText(english.text('skill.sub_1d'));
  await game.wait(1000);
  await page.keyboard.press('Enter');
  const { progress } = await progressOn(page);
  expect(progress.level).toBe('sub_1d');
  expect(Object.keys(progress.targetTimes)).toEqual(['add_1d']);
});

test('can be skipped, and then nothing is kept', async ({ page }) => {
  const game = new PlacementTest(page);
  await game.openWithHeldClock(address);
  await expect(game.intro).toContainText(english.text('placement.optional'));
  await game.wait(1000);
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  expect(await progressOn(page)).toMatchObject({ hasStarted: false, progress: { level: 'add_1d', targetTimes: {} } });
});

test('left before any answer, says that the Training starts at the first level', async ({ page }) => {
  const game = new PlacementTest(page);
  await game.openWithHeldClock(address);
  await game.play();
  await game.leave();
  await expect(game.end).toContainText(english.text('placement.noAnswers'));
  await expect(game.end.locator('dl')).toHaveCount(0);
  await game.wait(1000);
  await page.keyboard.press('Enter');
  expect((await progressOn(page)).hasStarted).toBe(false);
});

test('ignores the presses meant for the screen before', async ({ page }) => {
  const game = new PlacementTest(page);
  await game.openWithHeldClock(address);
  // The clock stood still since the page opened, or almost.
  await page.reload();
  await game.isReady();
  await page.keyboard.press('Enter');
  await expect(game.intro).toBeVisible();

  await game.play();
  await game.giveLevel(...fail);
  await game.isEnded();
  await page.keyboard.press('Enter');
  // The end closes only after the save, so a press that worked would take a moment to show.
  expect(await page.evaluate(storedAnswers)).toBe(5);
  await game.wait(100);
  await expect(game.end).toBeVisible();
  await game.wait(1000);
  await page.keyboard.press('Enter');
  await progressOn(page);
});

test('says to a screen reader what the test is, each question, each answer and the end', async ({ page }) => {
  const game = new PlacementTest(page);
  await game.openWithHeldClock(address);
  await expect(game.playButton).toHaveAccessibleDescription(new RegExp(english.text('placement.aim').replaceAll('.', '\\.')));
  await expect(game.playButton).toHaveAccessibleDescription(/optional/);
  await game.play();
  await expect(game.status).toHaveText(await game.question());
  await game.answer('right');
  await expect(game.status).toHaveText(english.text('placement.hit'));
  await game.answer('wrong');
  await expect(game.status).toHaveText(/^Wrong\. The answer is \d+$/);
  await game.giveLevel(false, false, false);
  await game.isEnded();
  await expect(game.status).toHaveText(
    `${english.text('placement.startsAt')} ${english.text('skill.add_1d')}. ` +
      english.text('placement.stopped', { hitsToPass: 4, questions: 5 }),
  );
});

test('says when nothing could be saved, and tries again', async ({ page }) => {
  const game = new PlacementTest(page);
  await fillStorage(page);
  await game.openWithHeldClock(address);
  await game.play();
  await game.giveLevel(...fail);
  await game.isEnded();
  await expect(game.end.getByRole('alert')).toContainText(english.text('storage.full'));
  await page.evaluate(() => (window as unknown as { freeSpace(): void }).freeSpace());
  await game.wait(1000);
  await game.button('storage.retry').click();
  await expect(game.end.getByRole('alert')).toBeHidden();
  await expect(game.playButton).toBeFocused();
  await expect.poll(() => page.evaluate(storedAnswers)).toBe(5);
});

test('waits for the save before it ends, and ends once', async ({ page }) => {
  const game = new PlacementTest(page);
  await game.openWithHeldClock(address);
  await game.play();
  await game.giveLevel(...fail);
  await expect.poll(() => page.evaluate(storedAnswers)).toBe(5);
  const release = await holdStorage(page);
  await game.isEnded();
  await game.wait(1000);
  // Two presses before React can draw anything.
  await game.playButton.evaluate((button: HTMLButtonElement) => {
    button.click();
    button.click();
  });
  await game.wait(100);
  await expect(game.end).toBeVisible();
  await expect(page.locator('hr')).toHaveCount(0);
  await release();
  await progressOn(page);
  await expect(page.locator('hr')).toHaveCount(1);
});

test('does not end over a failure that nobody has seen', async ({ page }) => {
  const game = new PlacementTest(page);
  await fillStorage(page);
  await game.openWithHeldClock(address);
  await game.play();
  await game.giveLevel(...fail);
  await game.isEnded();
  const problem = game.end.getByRole('alert');
  await expect(problem).toBeVisible();
  await game.wait(1000);
  const release = await holdStorage(page);
  await game.button('storage.retry').click();
  await expect(problem).toBeHidden();
  await page.keyboard.press('Enter');
  await release();
  await expect(problem).toBeVisible();
  await expect(page.locator('hr')).toHaveCount(0);
  // Now it has been seen.
  await page.keyboard.press('Enter');
  await progressOn(page);
});

for (const [name, texts, wrong] of [
  ['English', english, /this level/i],
  ['Portuguese', portuguese, /(neste|deste) nível/i],
] as const) {
  test.describe(`in ${name}`, () => {
    test.use({ locale: texts.locale });
    test('says nothing untrue on leaving under the last feedback of a passed level', async ({ page }) => {
      const game = new PlacementTest(page, texts);
      await game.openWithHeldClock(address);
      await game.play();
      await game.giveLevel(...pass);
      await page.keyboard.press('Escape');
      // The corner still says level 1, and the Training starts at level 2.
      await expect(game.run.locator('.run-corner')).toContainText(texts.text('placement.level', { level: 1 }));
      const dialog = page.getByRole('dialog');
      await expect(dialog).toContainText(texts.text('placement.leaveWarning'));
      await expect(dialog).not.toContainText(wrong);
      await dialog.getByRole('button', { name: texts.text('placement.leave') }).click();
      await game.isEnded();
      await expect(game.end.getByRole('heading', { level: 1 })).toContainText(texts.text('skill.sub_1d'));
      await expect(game.end).not.toContainText(/left the test at this level|saiu do teste neste nível/);
    });
  });
}

test.describe('on a phone', () => {
  test.use({ viewport: { width: 375, height: 667 }, hasTouch: true, isMobile: true });

  test('goes from the start to the Training by touch only', async ({ page }) => {
    const game = new PlacementTest(page, english, 'touch');
    await game.openWithHeldClock(address);
    await game.play();
    await game.giveLevel(...pass);
    await game.giveLevel(...fail);
    await game.isEnded();
    await game.wait(1000);
    await game.playButton.tap();
    expect((await progressOn(page)).progress.level).toBe('sub_1d');
  });

  test('does not type with the second tap of a double one', async ({ page }) => {
    const game = new PlacementTest(page, english, 'touch');
    await game.openWithHeldClock(address);
    await game.wait(1000);
    await game.playButton.tap();
    await expect(game.run).toBeVisible();
    await page.getByRole('button', { name: '7', exact: true }).tap();
    await expect(game.run.locator('.run-answer')).toHaveText('');
    await game.wait(1000);
    await page.getByRole('button', { name: '7', exact: true }).tap();
    await expect(game.run.locator('.run-answer')).toHaveText('7');
  });

  test('leaves by touch', async ({ page }) => {
    const game = new PlacementTest(page, english, 'touch');
    await game.openWithHeldClock(address);
    await game.play();
    await game.giveLevel(true);
    await game.question();
    await game.button('placement.leave').tap();
    await page.getByRole('dialog').getByRole('button', { name: english.text('placement.leave') }).tap();
    await game.isEnded();
    await expect(game.end).toContainText(english.text('placement.left'));
  });
});

test.describe('shows every screen whole', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } });

  for (const viewport of [
    { width: 320, height: 568 },
    { width: 568, height: 320 },
    { width: 820, height: 1180 },
    { width: 1280, height: 800 },
  ]) {
    test.describe(`at ${viewport.width}x${viewport.height}`, () => {
      test.use({ viewport });
      for (const { name, texts, letters } of [
        { name: 'in English', texts: english, letters: '100%' },
        { name: 'in Portuguese', texts: portuguese, letters: '100%' },
        { name: 'with texts 40% longer', texts: longTexts, letters: '100%' },
        { name: 'in Portuguese with letters twice as large', texts: portuguese, letters: '200%' },
      ]) {
        test.describe(name, () => {
          test.use({ locale: texts === portuguese ? 'pt-BR' : 'en-US' });

          test('and, in English, with no serious accessibility problem', async ({ page }) => {
            const game = new PlacementTest(page, texts);
            await game.openWithHeldClock(texts === longTexts ? `${address}?pseudo` : address);
            await page.addStyleTag({ content: `:root { font-size: ${letters}; }` });
            await freeAxeFromHeldClock(page);
            await visit(game, texts, async (screen) => {
              if (texts === english) expect.soft((await seriousProblems(page)).problems, screen).toEqual([]);
              if (letters === '100%' || screen !== 'leave dialog') {
                expect.soft(await brokenTexts(page), screen).toEqual([]);
                return;
              }
              // With letters this large the dialog scrolls, and only up and down.
              const dialog = page.getByRole('dialog');
              expect.soft(await dialog.evaluate((box) => box.scrollWidth - box.clientWidth), screen).toBe(0);
              for (const button of await dialog.getByRole('button').all()) {
                await button.scrollIntoViewIfNeeded();
                await expect.soft(button, screen).toBeInViewport({ ratio: 0.99 });
              }
            });
          });
        });
      }
    });
  }
});

async function visit(game: PlacementTest, texts: Translator, inspect: (screen: string) => Promise<void>): Promise<void> {
  const { page } = game;
  await expect(game.playButton).toHaveText(texts.text('placement.start'));
  await inspect('introduction');
  await game.play();
  await inspect('question');
  await game.giveLevel(true);
  await inspect('hit');
  await game.giveLevel(false);
  await inspect('miss');
  await game.question();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeVisible();
  await inspect('leave dialog');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog')).toBeHidden();
  await game.giveLevel(true, true, true);
  // The sixth level has a long name.
  for (let level = 0; level < 4; level++) await game.giveLevel(...pass);
  await game.giveLevel(...fail);
  await game.isEnded();
  await inspect('end');
}

/** Nothing fits from the start, until `freeSpace` is called on the page. */
async function fillStorage(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const { put, add } = IDBObjectStore.prototype;
    const full = () => {
      throw new DOMException('', 'QuotaExceededError');
    };
    Object.assign(IDBObjectStore.prototype, { put: full, add: full });
    Object.assign(window, { freeSpace: () => Object.assign(IDBObjectStore.prototype, { put, add }) });
  });
}

/** Keeps the game waiting for the database, as another tab in the middle of a long import does. */
async function holdStorage(page: Page): Promise<() => Promise<void>> {
  await page.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        let isHeld = true;
        Object.assign(window, { releaseStorage: () => (isHeld = false) });
        const opening = indexedDB.open('carry-one');
        opening.onerror = () => reject(new Error('The database did not open'));
        opening.onsuccess = () => {
          const database = opening.result;
          const transaction = database.transaction(['runs', 'training'], 'readwrite');
          transaction.oncomplete = () => database.close();
          // A transaction stays open while it has something to do.
          const goOn = () => {
            resolve();
            if (isHeld) transaction.objectStore('runs').count().onsuccess = goOn;
          };
          transaction.objectStore('runs').count().onsuccess = goOn;
        };
      }),
  );
  return () => page.evaluate(() => (window as unknown as { releaseStorage(): void }).releaseStorage());
}

/** The answers of the placement test in the database, or 0. */
function storedAnswers(): Promise<number> {
  return new Promise((resolve, reject) => {
    const opening = indexedDB.open('carry-one');
    opening.onerror = () => reject(new Error('The database did not open'));
    opening.onsuccess = () => {
      const request = opening.result.transaction('training').objectStore('training').getAll();
      request.onsuccess = () => {
        const [entry] = request.result as { answers: unknown[] }[];
        opening.result.close();
        resolve(entry?.answers.length ?? 0);
      };
    };
  });
}
