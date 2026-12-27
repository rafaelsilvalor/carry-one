import { expect, test } from './fixtures';
import { Game } from './game';
import { freeAxeFromHeldClock, seriousProblems } from './inspect';
import { visitScreens } from './screens';

// Without motion, axe never measures a color halfway through an animation.
test.use({ contextOptions: { reducedMotion: 'reduce' } });

for (const viewport of [
  { width: 360, height: 740 },
  { width: 820, height: 1180 },
  { width: 1280, height: 800 },
]) {
  test.describe(`at ${viewport.width}x${viewport.height}`, () => {
    test.use({ viewport });

    test('has no serious accessibility problem in any screen', async ({ page }) => {
      const game = new Game(page);
      await game.openWithHeldClock();
      await freeAxeFromHeldClock(page);
      await visitScreens(game, async (screen) => {
        const { problems, checked } = await seriousProblems(page);
        expect.soft(problems, screen).toEqual([]);
        expect(checked, `rules checked in: ${screen}`).toContain('color-contrast');
      });
    });
  });
}
