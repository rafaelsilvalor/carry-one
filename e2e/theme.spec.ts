import type { Page } from '@playwright/test';
import mix from '../themes/mix.json' with { type: 'json' };
import { paper } from '../tests/themes';
import { expect, test } from './fixtures';
import { Game } from './game';
import { brokenTexts, freeAxeFromHeldClock, seriousProblems } from './inspect';
import { lightThemeAddress } from './lightTheme';
import { visitScreens } from './screens';
import { portuguese } from './texts';

/** What the browser paints behind the game, and the colors of what it draws itself. */
const look = (page: Page) =>
  page.evaluate(() => {
    const { backgroundColor, colorScheme, fontFamily } = getComputedStyle(document.documentElement);
    return { backgroundColor, colorScheme, fontFamily };
  });
const paperLook = { backgroundColor: 'rgb(255, 255, 255)', colorScheme: 'light', fontFamily: 'Georgia, serif' };
const mixLook = { backgroundColor: 'rgb(7, 35, 31)', colorScheme: 'dark', fontFamily: 'system-ui, sans-serif' };

/** The frequency of every note that the game plays, in order. */
async function hearNotes(page: Page): Promise<() => Promise<number[]>> {
  await page.addInitScript(() => {
    const heard: number[] = [];
    Object.assign(window, { heard });
    const start = OscillatorNode.prototype.start;
    OscillatorNode.prototype.start = function (when) {
      heard.push(this.frequency.value);
      start.call(this, when);
    };
  });
  return () => page.evaluate(() => (window as unknown as { heard: number[] }).heard.splice(0));
}

test('changes colors, fonts and sounds at once, and keeps the choice', async ({ page }) => {
  const notes = await hearNotes(page);
  const game = new Game(page);
  await game.openWithHeldClock(lightThemeAddress);
  await game.openSettings('image');
  await expect(game.setting('theme.label')).toHaveAttribute('aria-valuetext', 'Mix');
  expect(await look(page)).toEqual(mixLook);

  await game.set('theme.label', 'Paper');
  expect(await look(page)).toEqual(paperLook);
  await game.play();
  await game.answer('right');
  await expect.poll(notes).toEqual(paper.sounds.hit.map(({ frequency }) => frequency));

  await game.reload();
  expect(await look(page)).toEqual(paperLook);

  await game.openSettings('image');
  await expect(game.setting('theme.label')).toHaveAttribute('aria-valuetext', 'Paper');
  await game.set('theme.label', 'Mix');
  expect(await look(page)).toEqual(mixLook);
  await game.play();
  await game.answer('right');
  await expect.poll(notes).toEqual(mix.sounds.hit.map(({ frequency }) => frequency));
});

test('has the names in the language of the game', async ({ page }) => {
  const game = new Game(page);
  await game.open(lightThemeAddress);
  await game.openSettings('language');
  await game.setting('language.label').press('ArrowRight');
  const inPortuguese = game.in(portuguese);
  await inPortuguese.openSettings('image');
  expect(await inPortuguese.offers('theme.label')).toEqual(['Mistura', 'Papel', 'Faixas', 'Azul']);
});

test('opens with Mix when the saved theme is no longer in the game', async ({ page }) => {
  const game = new Game(page);
  await game.open(lightThemeAddress);
  await game.openSettings('image');
  await game.set('theme.label', 'Paper');
  await game.open();
  expect(await look(page)).toEqual(mixLook);
});

for (const viewport of [
  { width: 360, height: 740 },
  { width: 1280, height: 800 },
]) {
  test.describe(`in a light theme at ${viewport.width}x${viewport.height}`, () => {
    // Without motion, axe never measures a color halfway through an animation.
    test.use({ viewport, contextOptions: { reducedMotion: 'reduce' } });

    test('every screen can be read, whole and without serious problems', async ({ page }) => {
      const game = new Game(page);
      await game.openWithHeldClock(lightThemeAddress);
      await game.openSettings('image');
      await game.set('theme.label', 'Paper');
      await game.goTo('again');
      await freeAxeFromHeldClock(page);
      await visitScreens(game, async (screen) => {
        const { problems, checked } = await seriousProblems(page);
        expect.soft(problems, screen).toEqual([]);
        expect(checked, `rules checked in: ${screen}`).toContain('color-contrast');
        expect.soft(await brokenTexts(page), screen).toEqual([]);
      });
    });
  });
}
