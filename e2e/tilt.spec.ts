import type { Page } from '@playwright/test';
import { tilts, type Tilt } from '../src/ui/theme/tilts';
import { expect, test } from './fixtures';
import { Game } from './game';
import { brokenTexts, freeAxeFromHeldClock, seriousProblems } from './inspect';
import { visitScreens } from './screens';
import { runAt, TrainingGame } from './trainingGame';

/** The whole game with the themes of the tests. */
const address = 'e2e/themes/';
const picker = (page: Page) => page.getByLabel('Angle');
const root = (page: Page) => page.locator('html');

/** Opens with the theme of the bands already chosen, and with a tilt if there is one. */
async function choose(page: Page, tilt?: Tilt): Promise<void> {
  await page.addInitScript((saved) => {
    localStorage.setItem('carry-one.theme', 'banded');
    if (saved !== undefined) localStorage.setItem('carry-one.tilt', saved);
  }, tilt);
}

/** The look of every stored entry, the Climbs first. */
function storedLooks(page: Page): Promise<unknown[]> {
  return page.evaluate(async () => {
    const resultOf = <T>(request: IDBRequest<T>) =>
      new Promise<T>((resolve, reject) => {
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(new Error('The database failed'));
      });
    const database = await resultOf(indexedDB.open('carry-one'));
    const looks: unknown[] = [];
    for (const name of ['runs', 'training']) {
      const entries = await resultOf<{ look?: unknown }[]>(database.transaction(name).objectStore(name).getAll());
      looks.push(...entries.map(({ look }) => look));
    }
    database.close();
    return looks;
  });
}

test('leans 4° at first, changes at once and never shows the old one on the next visit', async ({ page }) => {
  // Every tilt that the page has had, from before the game loads.
  await page.addInitScript(() => {
    const seen: (string | null)[] = [];
    Object.assign(window, { seen });
    new MutationObserver(() => seen.push(document.documentElement.getAttribute('data-tilt'))).observe(document, {
      attributeFilter: ['data-tilt'],
      subtree: true,
    });
  });
  const seen = () => page.evaluate(() => [...new Set((window as unknown as { seen: string[] }).seen)]);
  const game = new Game(page);
  await game.open(address);
  await expect(picker(page)).toHaveCount(0);
  await expect(root(page)).not.toHaveAttribute('data-tilt');

  await page.getByLabel('Theme').selectOption({ label: 'Banded' });
  await expect(picker(page).locator('option')).toHaveText(['4°', '10°', 'Straight numbers', 'All straight']);
  await expect(picker(page)).toHaveValue('deg4');
  await expect(root(page)).toHaveAttribute('data-tilt', 'deg4');

  await picker(page).selectOption({ label: '10°' });
  await expect(root(page)).toHaveAttribute('data-tilt', 'deg10');
  await page.reload();
  await expect(picker(page)).toHaveValue('deg10');
  expect(await seen()).toEqual(['deg10']);

  await page.getByLabel('Theme').selectOption({ label: 'Mix' });
  await expect(picker(page)).toHaveCount(0);
  await expect(root(page)).not.toHaveAttribute('data-tilt');
});

test('keeps in each run what was on the screen when it started', async ({ page }) => {
  const game = new TrainingGame(page);
  await game.openWithHeldClock(address);
  await game.climbRun();
  await expect.poll(() => storedLooks(page)).toEqual([{ theme: 'mix' }]);

  await choose(page, 'frame');
  await game.reload();
  await game.importRun(runAt('add_1d', 15));
  await game.goToTraining();
  await game.train();
  await game.answer('right');
  // The first of the Training was imported, and has none.
  const looks = [{ theme: 'mix' }, undefined, { theme: 'banded', tilt: 'frame' }];
  await expect.poll(async () => new Set(await storedLooks(page))).toEqual(new Set(looks));
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 375, height: 667 } });

  test('draws no bands, has no choice, and keeps a run without a tilt', async ({ page }) => {
    await choose(page, 'deg10');
    const game = new TrainingGame(page);
    await game.openWithHeldClock(address);
    await expect(page.getByLabel('Theme')).toHaveValue('banded');
    await expect(picker(page)).toHaveCount(0);
    await expect(root(page)).not.toHaveAttribute('data-tilt');
    await game.climbRun();
    await expect.poll(() => storedLooks(page)).toEqual([{ theme: 'banded' }]);
  });
});

for (const viewport of [
  { width: 800, height: 600 },
  { width: 1280, height: 800 },
  { width: 1920, height: 1080 },
]) {
  test.describe(`at ${viewport.width}x${viewport.height}`, () => {
    test.use({ viewport, contextOptions: { reducedMotion: 'reduce' } });

    for (const tilt of tilts) {
      test(`shows every screen of the Climb whole with ${tilt}`, async ({ page }) => {
        await choose(page, tilt);
        const game = new Game(page);
        await game.openWithHeldClock(address);
        await freeAxeFromHeldClock(page);
        await visitScreens(game, async (screen) => {
          expect.soft(await problemsOf(page), screen).toEqual([]);
          expect.soft((await seriousProblems(page)).problems, screen).toEqual([]);
        });
      });

      test(`shows the longest question of the Training and its help whole with ${tilt}`, async ({ page }) => {
        await choose(page, tilt);
        const game = new TrainingGame(page);
        await game.openWithHeldClock(address);
        await game.importRun(runAt('chain_3step', 15));
        await game.goToTraining();
        await game.train();
        await game.question();
        expect(await problemsOf(page)).toEqual([]);
        await game.answer('wrong');
        expect(await problemsOf(page)).toEqual([]);
      });
    }
  });
}

/**
 * The texts whole on the screen, and what is on a band inside it: before its tip, not over the keys and
 * not under the corners. The band is measured without the turn, which moves it and its text together.
 */
async function problemsOf(page: Page): Promise<string[]> {
  const onBands = await page.evaluate(() => {
    const stage = document.querySelector<HTMLElement>('.run-stage');
    if (stage === null) return [];
    const problems: string[] = [];
    const inkOf = (element: Element) => {
      const range = document.createRange();
      // Beside the digits there is a text only for screen readers, with a width of its own.
      range.selectNodeContents(element.querySelector(':scope > .digits') ?? element);
      return range.getBoundingClientRect();
    };
    const corner = Math.max(...[...document.querySelectorAll('.run-corner > *')].map((element) => inkOf(element).bottom));
    const below = document.querySelector('.run-help') ?? document.querySelector('.run-keys');
    const floor = below?.getBoundingClientRect().top ?? innerHeight;
    for (const selector of ['.run-question', '.run-answer', '.run-note']) {
      const element = document.querySelector(selector);
      if (!element?.textContent) continue;
      const { top, bottom } = inkOf(element);
      if (top < corner - 1) problems.push(`${selector} is under the corners`);
      if (bottom > floor + 1) problems.push(`${selector} is over the keys`);
    }
    stage.style.transform = 'none';
    for (const selector of ['.run-question', '.run-answer']) {
      const element = document.querySelector(selector) as HTMLElement;
      const tip = element.getBoundingClientRect().right - parseFloat(getComputedStyle(element, '::after').right);
      const lean = document.documentElement.dataset.tilt === 'frame' ? element.getBoundingClientRect().height * 0.45 : 0;
      if (element.textContent && inkOf(element).right > tip - lean) problems.push(`${selector} passes its band`);
    }
    stage.style.transform = '';
    return problems;
  });
  // The box around a turned text is larger than the text, and touches its neighbors.
  const turned = (await brokenTexts(page)).filter((problem) => !problem.includes(' is over '));
  const setTurn = (value: string) =>
    page.evaluate((transform) => {
      const stage = document.querySelector<HTMLElement>('.run-stage');
      if (stage) stage.style.transform = transform;
    }, value);
  await setTurn('none');
  const straight = await brokenTexts(page);
  await setTurn('');
  return [...turned, ...straight, ...onBands];
}
