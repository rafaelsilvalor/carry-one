import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { Game } from './game';
import { brokenTexts } from './inspect';
import { visitEvolution, visitScreens } from './screens';
import { threeMonths } from './threeMonths';
import { runAt, TrainingGame } from './trainingGame';

test.use({ contextOptions: { reducedMotion: 'reduce' } });

/** As the person sees it who scrolls the dialog, the only thing in a run that scrolls. */
async function brokenOnScreen(page: Page): Promise<string[]> {
  const dialog = page.getByRole('dialog');
  if (!(await dialog.isVisible())) return brokenTexts(page);
  return dialog.evaluate((element) => {
    const parts = [...element.querySelectorAll('h2, p, button')];
    const outside = parts.filter((part) => {
      part.scrollIntoView({ block: 'nearest' });
      const { left, right, top, bottom } = part.getBoundingClientRect();
      // A leaning part is wider than its words.
      return left < -1 || right > innerWidth + 1 || top < -1 || bottom > innerHeight + 1;
    });
    element.scrollTo(0, 0);
    return outside.map(({ textContent }) => `"${textContent}" cannot be reached`);
  });
}

/** In a theme with water, the words of the choice are on its bar, and have its color outside of it. */
async function wordsOutOfTheBar(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const bar = document.querySelector('.start .menu-bar')?.getBoundingClientRect();
    if (bar === undefined || bar.height === 0) return [];
    return [...document.querySelectorAll('.menu-row[data-marked] :is(.menu-name, .menu-about, .menu-value)')].flatMap((words) => {
      const { top, bottom } = words.getBoundingClientRect();
      return top < bar.top - 1 || bottom > bar.bottom + 1 ? [`"${words.textContent}" leaves its bar`] : [];
    });
  });
}

for (const chosenTheme of ['mix', 'blue']) {
  test.describe(`in ${chosenTheme}`, () => {
    test.use({ chosenTheme });

    for (const viewport of [
      { width: 360, height: 740 },
      { width: 800, height: 600 },
      { width: 1280, height: 800 },
    ]) {
      test.describe(`at ${viewport.width}x${viewport.height}`, () => {
        test.use({ viewport });

        test('shows every screen whole with letters twice as large', async ({ page }) => {
          const game = new Game(page);
          await game.openWithHeldClock();
          await page.addStyleTag({ content: ':root { font-size: 200%; }' });
          await visitScreens(game, async (screen) => {
            expect.soft([...(await brokenOnScreen(page)), ...(await wordsOutOfTheBar(page))], screen).toEqual([]);
          });
        });

        test('shows the Progress, the settings and the credits whole with letters twice as large', async ({ page }) => {
          const game = new Game(page);
          await game.openWithHeldClock();
          await game.import(threeMonths().file);
          await page.addStyleTag({ content: ':root { font-size: 200%; }' });
          await game.openSettings('image');
          expect.soft([...(await brokenTexts(page)), ...(await wordsOutOfTheBar(page))], 'settings').toEqual([]);
          if ((await game.setting('motion.label').count()) > 0) {
            // It brings two settings more.
            await game.set('motion.label', 'Full');
            await game.wait(1000);
            for (const line of await game.choices.all()) await expect(line).toBeInViewport({ ratio: 1 });
            expect.soft([...(await brokenTexts(page)), ...(await wordsOutOfTheBar(page))], 'settings with motion').toEqual([]);
            await game.set('motion.label', 'Still');
          }
          await game.openLine('system', 'credits');
          await expect(page.locator('.credits')).toBeVisible();
          expect.soft(await brokenTexts(page), 'credits').toEqual([]);
          await page.keyboard.press('Enter');
          await game.isReady();
          await game.wait(1000);
          await game.openEvolution();
          await visitEvolution(game, async (view) => expect.soft(await brokenTexts(page), view).toEqual([]));
        });
      });
    }

    for (const { name, viewport, css } of [
      // What is left of 1280x1024 for who enlarges the page to 400% on a computer.
      { name: 'with the page at 400%', viewport: { width: 320, height: 256 }, css: '' },
      {
        name: 'with the lines and the letters further apart',
        viewport: { width: 1280, height: 800 },
        css: '* { line-height: 1.5 !important; letter-spacing: 0.12em !important; word-spacing: 0.16em !important } p { margin-bottom: 2em !important }',
      },
    ]) {
      test.describe(name, () => {
        test.use({ viewport });

        test('keeps the question, the answer and the keys of every run apart and on the screen', async ({ page }) => {
          const game = new TrainingGame(page);
          await game.openWithHeldClock();
          if (css !== '') await page.addStyleTag({ content: css });
          const check = async (screen: string) => expect.soft(await brokenOnScreen(page), screen).toEqual([]);

          await game.play();
          await check('question');
          await game.answer('right');
          await check('hit');
          await game.answer('wrong');
          await check('miss');
          await game.question();
          await page.keyboard.press('Escape');
          await check('leave dialog');
          await page.keyboard.press('Tab');
          await page.keyboard.press('Tab');
          await page.keyboard.press('Enter');
          await game.wait(1000);
          await page.keyboard.press('Tab');
          await page.keyboard.press('Enter');
          await game.isReady();
          await game.wait(1000);

          await game.importRun(runAt('mul_near_base_2d', 15));
          await game.goToTraining();
          await game.train();
          await check('question of the Training');
          await game.answer('wrong');
          await check('mistake in the Training');
          for (let i = 0; i < 12 && (await game.button('help.steps').count()) === 0; i++) {
            await game.goOn();
            await game.answer('wrong');
          }
          await game.press('help.steps');
          const list = page.locator('.mistake-list');
          expect((await list.boundingBox())?.height, 'room for the steps').toBeGreaterThan(20);
          await expect.soft(page.locator('.mistake-list [data-state=now]'), 'the step').toBeInViewport({ ratio: 0.9 });
        });
      });
    }
  });
}

test('does not take the focus behind the shout of a new rung', async ({ page }) => {
  const game = new Game(page);
  await game.openWithHeldClock();
  await game.play();
  let moment = '';
  for (let i = 0; i < 9 && moment !== 'rung'; i++) moment = await game.answer('right');
  await expect(page.locator('.run-shout')).toBeVisible();
  await game.wait(500);
  await page.keyboard.press('Tab');
  await expect(page.locator('.run-shout')).toHaveCount(0);
  await expect(page.locator('.run button:focus')).toHaveCount(0);
  await page.keyboard.press('Tab');
  await expect(page.locator('.run button:focus')).toBeInViewport();
});
