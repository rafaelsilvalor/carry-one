import type { Page } from '@playwright/test';
import { tilts } from '../src/ui/theme/tilts';
import { expect, test } from './fixtures';
import { Game } from './game';
import { brokenTexts, freeAxeFromHeldClock, seriousProblems } from './inspect';
import { english, portuguese } from './texts';
import { threeMonths } from './threeMonths';
import { runAt, scenario, TrainingGame } from './trainingGame';

test.use({ contextOptions: { reducedMotion: 'reduce' } });

const map = (page: Page) => page.locator('.evolution-map');
const chosen = (page: Page) => page.locator('.evolution-map :checked');

async function start(page: Page, texts = english, address = '', withHistory = true): Promise<Game> {
  const game = new Game(page, texts);
  await game.openWithHeldClock(address);
  if (withHistory) await game.import(threeMonths().file);
  return game;
}

/** Every view of the screen, one after the other. */
async function visit(game: Game, inspect: (name: string) => Promise<void>): Promise<void> {
  const { page, texts } = game;
  await inspect('levels');
  await page.getByRole('radio', { name: /^4\. / }).check();
  await inspect('level with a chart');
  await page.locator('.evolution-week').last().hover();
  await expect(page.locator('.evolution-tip').last()).toBeVisible();
  await game.button('evolution.view.accuracy').click();
  await inspect('accuracy');
  await game.button('evolution.view.table').click();
  await inspect('table');
  await page.getByRole('radio', { name: new RegExp(`^${scenario.track.length}\\. `) }).check();
  await inspect('level without answers');
  await page.getByRole('button', { name: texts.text('evolution.records'), exact: true }).click();
  await inspect('records');
  await page.locator('.evolution-run').last().click();
  await inspect('records without a run');
}

test('says the same level as the Training', async ({ page }) => {
  const game = new TrainingGame(page);
  await game.openWithHeldClock();
  const run = runAt('sub_1d', 15);
  await game.importRun(run);
  await game.openEvolution();
  await expect(chosen(page)).toHaveAccessibleName('2. Subtraction with a one-digit answer');
  await expect(page.locator('.evolution-band')).toContainText(`You are here. Right in the target time: ${run.progress.counting.length} of the last 20. To move up, 18.`);
  await expect(page.locator('.evolution-gain')).toHaveCount(0);
  await page.getByRole('radio', { name: /^20\. / }).check();
  await expect(page.locator('.evolution-detail')).toContainText('No questions of this level yet');
  await game.playButton.click();
  await expect(page.locator('.training-home h1')).toContainText('level 2');
});

test('fills a block for each level that the Training mastered, and no other', async ({ page }) => {
  const { mastered } = threeMonths();
  expect(mastered.length).toBeGreaterThan(3);
  const game = await start(page);
  await game.openEvolution();
  await expect(page.locator('.evolution-mastered')).toHaveText(`${mastered.length} of ${scenario.track.length} levels mastered`);
  const filled = await page.locator('.evolution-level[data-mastered] input').evaluateAll((all) => all.map((input) => (input as HTMLInputElement).value));
  expect(filled.toSorted()).toEqual(mastered.toSorted());
});

test('tells who never played how to fill it', async ({ page }) => {
  const game = await start(page, english, '', false);
  await game.openEvolution();
  await expect(page.locator('.evolution-mastered')).toHaveText(`0 of ${scenario.track.length} levels mastered`);
  await expect(page.locator('.evolution-detail')).toContainText('The placement test, inside the Training');
  await expect(page.locator('.evolution-views')).toHaveCount(0);
  await expect(page.locator('.evolution-map [data-state=open]')).toHaveCount(scenario.track.length);
  await game.button('evolution.records').click();
  await expect(page.locator('.evolution-last')).toContainText('Play once to the end');
});

test('has in the table every week of the chart', async ({ page }) => {
  const game = await start(page);
  await game.openEvolution();
  await expect(page.locator('.evolution-gain')).toHaveText(/^You got \d+% faster in the last 4 weeks$/);
  await page.getByRole('radio', { name: /^4\. / }).check();
  const chart = await page.getByRole('img', { name: /^Time\. / }).getAttribute('aria-label');
  await game.button('evolution.view.table').click();
  const rows = await page.locator('.evolution-table tbody tr').evaluateAll((all) =>
    all.map((row) => [...row.children].map((cell) => cell.textContent)),
  );
  const points = chart?.replace(/^Time\. |\.$/g, '').split('; ') ?? [];
  expect(points.length).toBeGreaterThan(1);
  for (const point of points) expect(rows.map(([week, time]) => `${week}: ${time}`)).toContain(point);
});

test('says that it could not be read, and tries again', async ({ page }) => {
  const game = await start(page, english, '', false);
  await page.evaluate(() => {
    const { transaction } = IDBDatabase.prototype;
    Object.assign(window, { heal: () => Object.assign(IDBDatabase.prototype, { transaction }) });
    IDBDatabase.prototype.transaction = () => {
      throw new DOMException('', 'UnknownError');
    };
  });
  await game.button('evolution.title').click();
  await expect(page.getByRole('alert')).toContainText('Your progress could not be read.');
  await page.evaluate(() => (window as unknown as { heal(): void }).heal());
  await game.wait(1000);
  await game.button('storage.retry').click();
  await expect(map(page)).toBeVisible();
});

test.describe('in Blue', () => {
  test.use({ chosenTheme: 'blue' });

  test('opens, chooses and closes only with the keyboard, and the menu is where it was', async ({ page }) => {
    const game = await start(page);
    await page.keyboard.press('Escape');
    const row = page.getByRole('radio', { name: 'Progress', exact: true });
    while (!(await row.isChecked())) await page.keyboard.press('ArrowUp');
    await expect(page.locator('.menu-tide i')).toHaveCount(scenario.track.length);
    await page.keyboard.press('Enter');
    await expect(map(page)).toBeVisible();
    await expect(game.playButton).toBeFocused();
    await game.wait(1000);
    await page.keyboard.press('Shift+Tab');
    while (!(await map(page).evaluate((element) => element.contains(document.activeElement)))) await page.keyboard.press('Shift+Tab');
    await expect(chosen(page)).toBeFocused();
    // Each press has to move it: past the last one below, the keys would do nothing until the time is over.
    for (let level = await chosen(page).getAttribute('value'); level !== 'add_2d_1d'; level = await chosen(page).getAttribute('value')) {
      await page.keyboard.press('ArrowDown');
      await expect(chosen(page)).not.toHaveAttribute('value', level ?? '');
    }
    await page.keyboard.press('ArrowUp');
    await expect(chosen(page)).toHaveAttribute('value', 'add_no_carry_2d');
    await page.keyboard.press('ArrowRight');
    await expect(chosen(page)).toHaveAttribute('value', 'sub_no_borrow_2d');
    await page.keyboard.press('ArrowDown');
    await expect(chosen(page)).toBeFocused();
    await expect(chosen(page)).toHaveAttribute('value', 'sub_2d_1d');
    // A click on the water does not take the keyboard away.
    await page.mouse.click(1270, 10);
    await page.keyboard.press('Escape');
    await expect(row).toBeChecked();
    await expect(game.playButton).toBeFocused();
  });

  for (const tilt of tilts) {
    for (const viewport of [{ width: 800, height: 600 }, { width: 1366, height: 641 }, { width: 1280, height: 800 }, { width: 1920, height: 1080 }]) {
      test.describe(`with ${tilt} at ${viewport.width}x${viewport.height}`, () => {
        test.use({ viewport, locale: 'pt-BR' });

        test('shows everything whole, on the panel or on a plate', async ({ page }) => {
          await page.addInitScript((id) => localStorage.setItem('carry-one.tilt', id), tilt);
          const game = await start(page, portuguese);
          await game.openEvolution();
          await visit(game, async (name) => {
            expect.soft(await brokenTexts(page), name).toEqual([]);
            expect.soft(await textsOverWater(page), name).toEqual([]);
          });
        });
      });
    }
  }
});

for (const viewport of [{ width: 320, height: 568 }, { width: 375, height: 667 }, { width: 820, height: 1180 }, { width: 1280, height: 800 }]) {
  test.describe(`at ${viewport.width}x${viewport.height}`, () => {
    test.use({ viewport, locale: 'pt-BR' });

    test('has no serious accessibility problem, and shows everything whole', async ({ page }) => {
      const game = await start(page, portuguese);
      await freeAxeFromHeldClock(page);
      await game.openEvolution();
      await visit(game, async (name) => {
        expect.soft(await brokenTexts(page), name).toEqual([]);
        expect.soft((await seriousProblems(page)).problems, name).toEqual([]);
      });
    });
  });
}

test.describe('in Blue, for axe', () => {
  test.use({ chosenTheme: 'blue' });

  test('has no serious accessibility problem', async ({ page }) => {
    const game = await start(page);
    await freeAxeFromHeldClock(page);
    await game.openEvolution();
    await visit(game, async (name) => expect.soft((await seriousProblems(page)).problems, name).toEqual([]));
  });
});

/** Every text to the right of the panel has a plate of its own behind it. */
function textsOverWater(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const { clipPath } = getComputedStyle(document.querySelector('.evolution') as HTMLElement, '::before');
    const [topEnd = 0, bottomEnd = 0] = [...clipPath.matchAll(/(-?[\d.]+)px (?:0px|100%)/g)].map(([, x]) => Number(x)).slice(1, 3);
    const problems: string[] = [];
    const walker = document.createTreeWalker(document.querySelector('.evolution') as HTMLElement, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const { parentElement: parent, textContent } = walker.currentNode;
      if (!parent || !textContent?.trim() || parent.closest('.sr-only') || getComputedStyle(parent).visibility === 'hidden') continue;
      const range = document.createRange();
      range.selectNodeContents(walker.currentNode);
      const { right, bottom, width } = range.getBoundingClientRect();
      const edge = topEnd + ((bottomEnd - topEnd) * bottom) / innerHeight;
      if (width === 0 || bottom > innerHeight || right <= edge) continue;
      let around: Element | null = parent;
      while (around && !around.matches('main') && getComputedStyle(around).backgroundColor === 'rgba(0, 0, 0, 0)') around = around.parentElement;
      if (!around || around.matches('main')) problems.push(textContent);
    }
    return problems;
  });
}
