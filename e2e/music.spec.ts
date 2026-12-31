import type { Page } from '@playwright/test';
import { credits } from '../src/ui/credits/credits';
import { bandProblems, brokenTexts, seriousProblems } from './inspect';
import { expect, test } from './fixtures';
import { Game } from './game';

/** The files that the browser asked for, by name, without the letters that the build adds. */
function musicOf(page: Page): string[] {
  const names: string[] = [];
  page.on('request', (request) => {
    const name = /([a-z]+)[^/]*\.mp3$/.exec(request.url())?.[1];
    if (name !== undefined) names.push(name);
  });
  return names;
}

test.describe('with music', () => {
  test.use({ hasMusic: true });

  test('waits for the first key, and each screen brings only its own', async ({ page }) => {
    const music = musicOf(page);
    const game = new Game(page);
    await game.open();
    expect(music).toEqual([]);
    await page.keyboard.press('Shift');
    await expect.poll(() => music).toEqual(['menu']);
    await game.play();
    await expect.poll(() => music).toEqual(['menu', 'climb']);
  });

  test('is turned off apart from the sounds, and stays off on the next visit', async ({ page }) => {
    const music = musicOf(page);
    const game = new Game(page);
    await game.open();
    await game.openSettings('audio');
    for (let i = 0; i < 6; i++) await game.setting('music.volume').press('ArrowLeft');
    await expect(game.setting('music.volume')).toHaveAttribute('aria-valuetext', '30%');
    await game.set('music.label', false);
    await expect(game.setting('music.volume')).toHaveCount(0);
    await expect(game.setting('sound.label')).toBeChecked();
    const before = music.length;
    await game.reload();
    await page.keyboard.press('Shift');
    await game.play();
    await expect(game.button('music.label')).toHaveAttribute('aria-pressed', 'false');
    expect(music.slice(before)).toEqual([]);
    await game.button('music.label').click();
    await expect.poll(() => music.slice(before)).toEqual(['climb']);
    expect(await page.evaluate(() => localStorage.getItem('carry-one.music'))).toBe('on 30');
  });

  test('decodes in the browser, longer than the end of its loop', async ({ page }) => {
    await new Game(page).open();
    const ready = page.waitForResponse(/menu[^/]*\.mp3$/);
    await page.keyboard.press('Shift');
    const address = (await ready).url();
    const seconds = await page.evaluate(async (from) => {
      const bytes = await (await fetch(from)).arrayBuffer();
      return (await new AudioContext().decodeAudioData(bytes)).duration;
    }, address);
    expect(seconds).toBeGreaterThan(131.27143 + 0.2);
  });
});

test('the game is the same when no music comes', async ({ browser }) => {
  // Its own device, because the browser writes each failed download in the console.
  const context = await browser.newContext({ locale: 'en-US' });
  const page = await context.newPage();
  await page.route(/\.mp3$/, (route) => route.abort());
  const broken: string[] = [];
  page.on('pageerror', (error) => broken.push(error.message));
  const game = new Game(page);
  await game.open();
  await game.play();
  expect(await game.answer('right')).toBe('hit');
  expect(broken).toEqual([]);
  await context.close();
});

for (const { theme, viewport } of [
  { theme: 'blue', viewport: { width: 1280, height: 800 } },
  { theme: 'blue', viewport: { width: 800, height: 600 } },
  { theme: 'mix', viewport: { width: 1280, height: 800 } },
  { theme: 'mix', viewport: { width: 375, height: 667 } },
]) {
  test.describe(`the credits in ${theme} at ${viewport.width}`, () => {
    test.use({ chosenTheme: theme, viewport, contextOptions: { reducedMotion: 'reduce' } });

    test('name every work with its license, and come back', async ({ page }) => {
      const game = new Game(page);
      await game.open();
      await game.openLine('system', 'credits');
      const list = page.getByRole('listitem');
      await expect(list).toHaveCount(credits.length);
      for (const [i, { work, author, guests = '', address, license }] of credits.entries()) {
        await expect(list.nth(i)).toContainText(author);
        await expect(list.nth(i)).toContainText(guests);
        await expect(list.nth(i).getByRole('link', { name: work })).toHaveAttribute('href', address);
        await expect(list.nth(i).getByRole('link', { name: license.name })).toHaveAttribute('href', license.address);
      }
      expect.soft(await brokenTexts(page)).toEqual([]);
      if (viewport.width >= 800) expect.soft(await bandProblems(page)).toEqual([]);
      expect.soft((await seriousProblems(page)).problems).toEqual([]);
      await game.button('credits.back').click();
      await expect(game.playButton).toBeFocused();
      await game.isMarked('credits');
    });
  });
}
