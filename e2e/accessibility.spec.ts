import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { Game } from './game';
import { visitScreens } from './screens';

// Without motion, axe never measures a color halfway through an animation.
test.use({ contextOptions: { reducedMotion: 'reduce' } });

for (const viewport of [
  { width: 360, height: 740 },
  { width: 1280, height: 800 },
]) {
  test.describe(`at ${viewport.width}x${viewport.height}`, () => {
    test.use({ viewport });

    test('has no serious accessibility problem in any screen', async ({ page }) => {
      const game = new Game(page);
      await game.openWithHeldClock();
      await freeAxeFromHeldClock(page);
      await visitScreens(game, async (screen) => {
        // Without the legacy mode, axe ends in a second page, where the held clock stops it.
        const { violations, passes } = await new AxeBuilder({ page }).setLegacyMode().analyze();
        const serious = violations.filter(({ impact }) => impact === 'serious' || impact === 'critical');
        const found = serious.map(({ id, nodes }) => `${id}: ${nodes.map(({ target }) => target.join(' ')).join(', ')}`);
        expect.soft(found, screen).toEqual([]);
        expect(passes.map(({ id }) => id), `rules checked in: ${screen}`).toContain('color-contrast');
      });
    });
  });
}

/** Axe takes its steps with timers of zero, which would wait forever. The game has none of those. */
async function freeAxeFromHeldClock(page: Page): Promise<void> {
  await page.evaluate(() => {
    const held = window.setTimeout;
    const free = (run: () => void, ms = 0) => (ms > 0 ? held(run, ms) : (queueMicrotask(run), 0));
    window.setTimeout = free as typeof window.setTimeout;
  });
}
