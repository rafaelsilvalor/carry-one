import scenario from '../scenarios/climb-add-sub.json' with { type: 'json' };
import { expect, test } from './fixtures';
import { Game } from './game';
import { brokenTexts } from './inspect';
import { visitEvolution, visitScreens } from './screens';
import { english, longTexts, portuguese } from './texts';
import { threeMonths } from './threeMonths';

test.use({ contextOptions: { reducedMotion: 'reduce' } });

for (const chosenTheme of ['mix', 'blue']) {
  test.describe(`in ${chosenTheme}`, () => {
    test.use({ chosenTheme });

    for (const viewport of [
      { width: 320, height: 568 },
      { width: 820, height: 1180 },
      { width: 1280, height: 800 },
    ]) {
      test.describe(`at ${viewport.width}x${viewport.height}`, () => {
        test.use({ viewport });

        test('shows texts 40% longer in every screen, whole and without scrolling sideways', async ({ page }) => {
          const game = new Game(page, longTexts);
          await game.openWithHeldClock('?pseudo');
          await expect(page.getByLabel(longTexts.text('language.label'))).toHaveValue(longTexts.locale);
          await visitScreens(game, async (screen) => {
            expect.soft(await brokenTexts(page), screen).toEqual([]);
          });
        });

        test('shows every view of the Progress whole with texts 40% longer', async ({ page }) => {
          const game = new Game(page, longTexts);
          await game.openWithHeldClock('?pseudo');
          await game.import(threeMonths().file);
          await game.openEvolution();
          await visitEvolution(game, async (view) => expect.soft(await brokenTexts(page), view).toEqual([]));
        });

        test('shows the credits whole with texts 40% longer, also with letters twice as large', async ({ page }) => {
          const game = new Game(page, longTexts);
          await game.openWithHeldClock('?pseudo');
          await game.openSettings();
          await game.button('credits.title').click();
          await expect(page.locator('.credits')).toBeVisible();
          expect(await brokenTexts(page)).toEqual([]);
          await page.addStyleTag({ content: ':root { font-size: 200%; }' });
          expect(await brokenTexts(page)).toEqual([]);
        });

        test('shows the start whole with texts 40% longer and letters twice as large', async ({ page }) => {
          const game = new Game(page, longTexts);
          await game.openWithHeldClock('?pseudo');
          await page.addStyleTag({ content: ':root { font-size: 200%; }' });
          expect(await brokenTexts(page)).toEqual([]);
          await game.chooseNextClimb();
          expect(await brokenTexts(page)).toEqual([]);
        });

        test('shows the longest chain whole, also after a mistake and in the result', async ({ page }) => {
          // The scenario on the screen has no chains.
          const rungs = scenario.rungs.map((rung) => ({ ...rung, skills: ['chain_3step'] }));
          await page.route('**/scenarios/climb-add-sub.json*', (route) =>
            route.fulfill({ contentType: 'text/javascript', body: `export default ${JSON.stringify({ ...scenario, rungs })}` }),
          );
          const game = new Game(page, longTexts);
          await game.openWithHeldClock('?pseudo');
          await game.play();
          const longest = /^\d × \d [+−] \d\d [+−] \d\d$/;
          while (!longest.test(await game.question())) await game.answer('right');
          expect(await brokenTexts(page)).toEqual([]);
          expect(await game.answer('wrong')).toBe('miss');
          expect(await brokenTexts(page)).toEqual([]);
          await game.question();
          await game.leave();
          await expect(game.result.locator('.weak-example .sr-only')).toHaveText(longest);
          expect(await brokenTexts(page)).toEqual([]);
        });
      });
    }

    for (const texts of [english, portuguese]) {
      test.describe(`on a tablet in ${texts.text('language.name')}`, () => {
        test.use({ viewport: { width: 820, height: 1180 }, locale: texts.locale });

        test('shows the start and the result whole with letters twice as large', async ({ page }) => {
          const game = new Game(page, texts);
          await game.openWithHeldClock();
          await page.addStyleTag({ content: ':root { font-size: 200%; }' });
          expect(await brokenTexts(page)).toEqual([]);
          await game.play();
          await game.playUntilThirdMistake(1);
          expect(await brokenTexts(page)).toEqual([]);
        });
      });
    }
  });
}
