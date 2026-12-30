import { readFileSync } from 'node:fs';
import type { Page } from '@playwright/test';
import addSub from '../scenarios/climb-add-sub.json' with { type: 'json' };
import blue from '../themes/blue.json' with { type: 'json' };
import mix from '../themes/mix.json' with { type: 'json' };
import { tilts } from '../src/ui/theme/tilts';
import { expect, test } from './fixtures';
import { Game } from './game';
import { english, portuguese } from './texts';
import { runAt, scenario, TrainingGame } from './trainingGame';

const theme = (page: Page) => page.evaluate(() => document.documentElement.dataset.water !== undefined);
const row = (page: Page, name: string) => page.getByRole('radio', { name, exact: true });
const steps = (page: Page, step: string) => page.locator(`.menu-steps [data-step="${step}"]`);

test.describe('on the first visit', () => {
  test.use({ chosenTheme: null });

  test('is Blue on a computer, and another size of the window does not change it', async ({ page }) => {
    const game = new Game(page);
    await game.open();
    expect(await theme(page)).toBe(true);
    await page.setViewportSize({ width: 700, height: 800 });
    await expect(page.getByLabel('Theme')).toHaveValue('blue');
    await expect(page.locator('.menu-scene')).toHaveCount(0);
  });

  test.describe('on a phone', () => {
    test.use({ viewport: { width: 375, height: 667 } });

    test('is Mix', async ({ page }) => {
      await new Game(page).open();
      await expect(page.getByLabel('Theme')).toHaveValue('mix');
    });
  });
});

/** The fonts that come with the game, by the name that a theme uses. */
const fontFiles = new Map(
  [...readFileSync('src/ui/fonts/fonts.css', 'utf8').matchAll(/font-family: '(.+)';\s+src: url\('\.\/(.+)\.woff2'\)/g)].map(([, name = '', file = '']) => [name, file]),
);

// They only show if they come before the first screen, so the page asks for them before the game does.
for (const { chosen, width, opens } of [
  { chosen: null, width: 1280, opens: blue },
  { chosen: null, width: 375, opens: mix },
  { chosen: 'blue', width: 375, opens: blue },
  { chosen: 'mix', width: 1280, opens: mix },
  { chosen: 'gone', width: 1280, opens: blue },
]) {
  test.describe(`with ${chosen ?? 'no theme'} chosen, ${width} wide`, () => {
    test.use({ chosenTheme: chosen, viewport: { width, height: 800 } });

    test('asks at once for the letters of the theme that opens', async ({ page }) => {
      await new Game(page).open();
      const asked = await page.locator('link[rel="preload"][as="font"]').evaluateAll((links) =>
        (links as HTMLLinkElement[]).filter(({ media }) => matchMedia(media).matches).map(({ href }) => /([a-z-]+)-[^/]*$/.exec(href)?.[1]),
      );
      const { display, text } = opens.typography;
      const files = [display, text].flatMap(({ family }) => fontFiles.get(family[0] ?? '') ?? []);
      expect(files).not.toEqual([]);
      expect(asked).toEqual(files);
    });
  });
}

test.describe('the menu of Blue', () => {
  test.use({ chosenTheme: 'blue' });

  test('goes through every row with the arrows, from the action, and each one has its scene', async ({ page }) => {
    const game = new Game(page);
    await game.open();
    await expect(page.locator('.menu-steps i')).toHaveCount(addSub.rungs.length);
    await page.keyboard.press('ArrowDown');
    await expect(row(page, 'Every area')).toBeChecked();
    await expect(page.locator('.menu-steps i')).toHaveCount(12);
    await page.keyboard.press('ArrowDown');
    await expect(row(page, 'Sprint')).toBeChecked();
    await expect(page.locator('.menu-plate')).toContainText('2:00');
    // To the sides are its difficulties, and the arrows down and up keep to the list.
    await page.keyboard.press('ArrowRight');
    await expect(row(page, 'Medium')).toBeChecked();
    await page.keyboard.press('ArrowLeft');
    await expect(row(page, 'Easy')).toBeChecked();
    await page.keyboard.press('ArrowDown');
    await expect(row(page, 'Training')).toBeChecked();
    await expect(page.locator('.menu-steps i')).toHaveCount(scenario.track.length);
    await page.keyboard.press('ArrowDown');
    await expect(row(page, 'Progress')).toBeChecked();
    await expect(page.locator('.menu-tide i')).toHaveCount(scenario.track.length);
    await page.keyboard.press('ArrowDown');
    await expect(row(page, 'Settings')).toBeChecked();
    await expect(page.locator('.menu-scene')).toHaveCount(0);
    await page.keyboard.press('Enter');
    await expect(page.getByLabel('Language')).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(game.playButton).toBeFocused();
    // Around, back to the first.
    await page.keyboard.press('ArrowDown');
    await expect(row(page, 'Add and subtract')).toBeChecked();
    await page.keyboard.press('Enter');
    await game.question();
  });

  test('chooses with one click and opens with another, and two fast ones do not start two runs', async ({ page }) => {
    const game = new Game(page);
    await game.open();
    await game.choices.nth(3).click();
    await expect(row(page, 'Training')).toBeChecked();
    await expect(page.locator('.menu-cover')).toHaveCount(0);
    await game.choices.last().click();
    await game.choices.last().click();
    await expect(page.getByLabel('Language')).toBeFocused();
    await game.choices.first().click();
    await expect(row(page, 'Add and subtract')).toBeChecked();
    await game.choices.first().click();
    await expect(page.locator('.menu-cover')).toHaveCount(1);
    await game.question();
  });

  test('shows the record and its rung, and the level of the Training', async ({ page }) => {
    // The held clock would paint thousands of frames.
    await page.addInitScript(() => localStorage.setItem('carry-one.motion', 'still'));
    const game = new TrainingGame(page);
    await game.openWithHeldClock();
    await expect(page.locator('.menu-plate')).toHaveText('No record yet');
    await game.play();
    const climb = game.in(english);
    await climb.playUntilThirdMistake(7);
    const { total } = await climb.sum();
    await climb.goToStart();
    await expect(page.locator('.menu-plate')).toContainText('Rung 2 of 8');
    expect(await game.recordTotal()).toBe(total);
    await expect(steps(page, 'done')).toHaveCount(1);
    await expect(steps(page, 'here')).toHaveCount(1);

    await game.importRun(runAt('sub_1d', 15));
    await game.entry.check();
    await expect(page.locator('.menu-plate')).toContainText(`2 of ${scenario.track.length}`);
    await expect(steps(page, 'done')).toHaveCount(1);
  });

  test('turns a constant into a credit', async ({ page }) => {
    const game = new Game(page);
    await game.openWithHeldClock();
    await game.wait(1000);
    for (let y = 100; y < 700; y += 40) {
      for (let x = 1100; x < 1280; x += 40) await page.mouse.click(x, y);
    }
    await expect.poll(() => page.locator('.water-names a').count()).toBeGreaterThan(1);
    await expect(row(page, 'Add and subtract')).toBeChecked();
    // The keyboard still works after it.
    await page.keyboard.press('ArrowDown');
    await expect(row(page, 'Every area')).toBeChecked();
  });

  test('keeps the choice while the water covers it', async ({ page }) => {
    const game = new Game(page);
    await game.openWithHeldClock();
    await page.keyboard.press('Enter');
    await expect(page.locator('.menu-cover')).toHaveCount(1);
    await page.keyboard.press('ArrowDown');
    await expect(row(page, 'Add and subtract')).toBeChecked();
    await game.wait(400);
    await expect(game.run).toBeVisible();
  });

  test('opens at once with the motion still', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('carry-one.motion', 'still'));
    const game = new Game(page);
    await game.openWithHeldClock();
    await page.keyboard.press('Enter');
    await expect(game.run).toBeVisible();
  });

  for (const tilt of tilts) {
    for (const viewport of [
      { width: 800, height: 600 },
      { width: 1366, height: 641 },
      { width: 1280, height: 800 },
      { width: 1920, height: 1080 },
      { width: 2560, height: 1440 },
      { width: 3840, height: 2160 },
    ]) {
      test.describe(`with ${tilt} at ${viewport.width}x${viewport.height}`, () => {
        test.use({ viewport, locale: 'pt-BR', contextOptions: { reducedMotion: 'reduce' } });

        test('keeps the bar on the edge, and everything whole', async ({ page }) => {
          await page.addInitScript((id) => localStorage.setItem('carry-one.tilt', id), tilt);
          const game = new Game(page, portuguese);
          await game.open();
          for (let i = 0; i < 6; i++) {
            expect.soft(await problemsOf(page), `row ${i}`).toEqual([]);
            await page.keyboard.press('ArrowDown');
          }
        });
      });
    }
  }
});

/** What leaves the screen or its bar, and a bar that does not end on the edge between the panel and the water. */
async function problemsOf(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const problems: string[] = [];
    const main = document.querySelector('.start-main') as HTMLElement;
    const inside = (element: Element) => {
      const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
      while (walker.nextNode()) {
        const node = walker.currentNode;
        // Heard, with a width of its own.
        if (node.parentElement?.closest('.sr-only')) continue;
        const range = document.createRange();
        range.selectNodeContents(node);
        const { left, right, top, bottom, width } = range.getBoundingClientRect();
        if (width > 0 && (left < 0 || right > innerWidth || top < 0 || bottom > innerHeight)) problems.push(`${node.textContent} leaves the screen`);
      }
    };
    const texts = '.start h1, .choice-name, .choice:has(:checked) .choice-description, .play, .menu-plate, .level';
    for (const element of document.querySelectorAll(texts)) inside(element);
    for (const element of document.querySelectorAll('.start-options > :not([hidden])')) if (element.checkVisibility()) inside(element);

    // In its own measures the panel is straight, whatever the tilt.
    main.style.transform = 'none';
    const bar = document.querySelector('.menu-bar')?.getBoundingClientRect();
    const chosen = document.querySelector('.choice:has(:checked)') as HTMLElement;
    const box = main.getBoundingClientRect();
    if (!bar || Math.abs(bar.right - box.right - 1) > 0.5) problems.push('the bar ends out of the edge');
    if (!bar || Math.abs(bar.top - (main.querySelector('.choices') as HTMLElement).getBoundingClientRect().top - chosen.offsetTop) > 1) problems.push('the bar is not on the choice');
    // With straight letters the top of the bar rises to the right, as in the band of the question.
    const climb = parseFloat(getComputedStyle(chosen).paddingTop);
    if (climb > 0 !== (document.documentElement.dataset.tilt === 'frame')) problems.push('the top of the bar has another shape');
    for (const element of chosen.querySelectorAll('.choice-name, .choice-description')) {
      const range = document.createRange();
      range.selectNodeContents(element);
      const text = range.getBoundingClientRect();
      if (bar && (text.right > bar.right - innerWidth * 0.032 || text.top < bar.top + climb || text.bottom > bar.bottom)) problems.push(`${element.textContent} leaves the bar`);
    }
    main.style.transform = '';
    return problems;
  });
}
