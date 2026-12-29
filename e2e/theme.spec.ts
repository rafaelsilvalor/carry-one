import type { Page } from '@playwright/test';
import mix from '../themes/mix.json' with { type: 'json' };
import { paper } from '../tests/themes';
import { expect, test } from './fixtures';
import { Game } from './game';
import { brokenTexts, freeAxeFromHeldClock, seriousProblems } from './inspect';
import { visitScreens } from './screens';

const withPaper = 'e2e/themes/';

const picker = (page: Page) => page.getByLabel('Theme');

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
  await game.openWithHeldClock(withPaper);
  await expect(picker(page)).toHaveValue('mix');
  expect(await look(page)).toEqual(mixLook);

  await picker(page).selectOption({ label: 'Paper' });
  expect(await look(page)).toEqual(paperLook);
  await game.playButton.focus();
  await game.play();
  await game.answer('right');
  await expect.poll(notes).toEqual(paper.sounds.hit.map(({ frequency }) => frequency));

  await game.reload();
  await expect(picker(page)).toHaveValue('paper');
  expect(await look(page)).toEqual(paperLook);

  await picker(page).selectOption({ label: 'Mix' });
  expect(await look(page)).toEqual(mixLook);
  await game.playButton.focus();
  await game.play();
  await game.answer('right');
  await expect.poll(notes).toEqual(mix.sounds.hit.map(({ frequency }) => frequency));
});

test('has the names in the language of the game', async ({ page }) => {
  const game = new Game(page);
  await game.open(withPaper);
  await page.getByLabel('Language').selectOption('pt-BR');
  await expect(page.getByLabel('Tema').locator('option')).toHaveText(['Mistura', 'Papel']);
});

test('has no choice with the themes of the game, which are one', async ({ page }) => {
  await new Game(page).open();
  await expect(page.getByLabel('Language')).toBeVisible();
  await expect(picker(page)).toHaveCount(0);
});

test('opens with the page of the saved theme, before the game loads', async ({ page }) => {
  const game = new Game(page);
  await game.open(withPaper);
  await picker(page).selectOption({ label: 'Paper' });

  await page.route('**/src/main.tsx*', (route) => route.fulfill({ contentType: 'text/javascript', body: '' }));
  // The game never comes, so this is the page while it loads. The background is the one of base.css.
  await page.addInitScript(() => {
    addEventListener('DOMContentLoaded', () => (document.documentElement.style.background = 'var(--color-bg)'));
  });
  await page.goto('');
  expect(await look(page)).toMatchObject({ backgroundColor: paperLook.backgroundColor, colorScheme: 'light' });
});

test('opens with Mix when the saved theme is no longer in the game', async ({ page }) => {
  const game = new Game(page);
  await game.open(withPaper);
  await picker(page).selectOption({ label: 'Paper' });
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
      await game.openWithHeldClock(withPaper);
      await picker(page).selectOption({ label: 'Paper' });
      await game.playButton.focus();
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
