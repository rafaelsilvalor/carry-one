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
const steps = (page: Page, step: string) => page.locator(`.menu-steps [data-step="${step}"]`);

test.describe('on the first visit', () => {
  test.use({ chosenTheme: null });

  test('is Blue on a computer, and another size of the window does not change it', async ({ page }) => {
    const game = new Game(page);
    await game.open();
    expect(await theme(page)).toBe(true);
    await page.setViewportSize({ width: 700, height: 800 });
    await expect(page.locator('.menu-scene')).toHaveCount(0);
    await game.openSettings('image');
    await expect(game.setting('theme.label')).toHaveAttribute('aria-valuetext', 'Blue');
  });

  test.describe('on a phone', () => {
    test.use({ viewport: { width: 375, height: 667 } });

    test('is Mix', async ({ page }) => {
      const game = new Game(page);
      await game.open();
      await game.openSettings('image');
      await expect(game.setting('theme.label')).toHaveAttribute('aria-valuetext', 'Mix');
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

  test('goes through every level with the arrows, and each line has its scene', async ({ page }) => {
    const game = new Game(page);
    await game.open();
    const drawn = page.locator('.menu-steps i');
    const press = async (key: string, id: string) => {
      await page.keyboard.press(key);
      await expect(game.line(id)).toBeFocused();
      await game.isMarked(id);
    };
    await expect(drawn).toHaveCount(addSub.rungs.length);
    await press('ArrowDown', 'play');
    await expect(page.locator('.menu-scene[data-run="blocks"]')).toHaveCount(1);
    await press('Enter', 'arcade');
    await press('ArrowRight', 'climb');
    await press('Enter', addSub.id);
    await press('ArrowDown', 'climb-all-areas');
    await expect(drawn).toHaveCount(12);
    // Around, and back to where the person was in each level.
    await press('ArrowDown', addSub.id);
    await press('Escape', 'climb');
    await press('ArrowDown', 'sprint');
    await press('Enter', 'sprint-light');
    await expect(page.locator('.menu-plate').first()).toContainText('2:00');
    await press('ArrowDown', 'sprint-medium');
    await press('ArrowLeft', 'sprint');
    await press('ArrowLeft', 'arcade');
    await press('ArrowDown', 'training');
    await press('Enter', 'train');
    await expect(drawn).toHaveCount(scenario.track.length);
    await press('Escape', 'training');
    await press('Escape', 'play');
    await press('ArrowDown', 'evolution');
    await expect(page.locator('.menu-tide i')).toHaveCount(scenario.track.length);
    await press('ArrowDown', 'system');
    await press('Enter', 'settings');
    await press('Enter', 'image');
    await press('Enter', 'theme');
    await expect(page.locator('.menu-scene')).toHaveCount(0);
    for (const id of ['image', 'settings', 'system']) await press('Escape', id);
    // In the first level there is nowhere to go back to.
    await press('Escape', 'system');
    await press('ArrowDown', 'again');
    await page.keyboard.press('Enter');
    await game.question();
  });

  test('marks with the mouse and opens with one click, and two fast ones do not start two runs', async ({ page }) => {
    const game = new Game(page);
    await game.open();
    await game.choices.nth(2).hover();
    await game.isMarked('evolution');
    await expect(page.locator('.menu-cover')).toHaveCount(0);
    await game.line('play').click();
    await game.isMarked('arcade');
    await page.locator('[data-back]').click();
    await game.isMarked('play');
    // The second click falls on what the first one opened, and does nothing there.
    await game.line('play').dblclick();
    await expect(game.line('arcade')).toBeVisible();
    await page.locator('[data-back]').click();
    await game.line('again').dblclick();
    await expect(page.locator('.menu-cover')).toHaveCount(1);
    await game.question();
  });

  test('opens the placement test and the records, without a stop on the way', async ({ page }) => {
    const game = new Game(page);
    await game.open();
    await game.openLine('play', 'training', 'test');
    await expect(page.locator('.placement-intro')).toBeVisible();
    await page.reload();
    await game.isReady();
    await game.openLine('evolution', 'records');
    await expect(page.locator('.evolution-last')).toBeVisible();
    await expect(page.locator('.evolution-map')).toHaveCount(0);
  });

  test('changes a setting with the mouse, on the arrow, on the side and on the line', async ({ page }) => {
    const game = new Game(page);
    await game.open();
    await game.openSettings('image');
    const theme = game.setting('theme.label');
    await page.getByRole('button', { name: 'Theme: next' }).click();
    await expect(theme).toHaveAttribute('aria-valuetext', 'Mix');
    await page.getByRole('button', { name: 'Theme: previous' }).click();
    await expect(theme).toHaveAttribute('aria-valuetext', 'Blue');
    await game.line('tilt').click({ position: { x: 100, y: 20 } });
    await expect(game.setting('tilt.label')).toHaveAttribute('aria-valuetext', '4°');

    await game.openSettings('audio');
    const sound = game.setting('sound.label');
    const off = page.locator('.menu-row[data-id="sound"] [data-side="off"]');
    await off.click();
    await expect(sound).not.toBeChecked();
    await off.click();
    await expect(sound).not.toBeChecked();
    await sound.click({ position: { x: 100, y: 20 } });
    await expect(sound).toBeChecked();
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
    await game.goTo('play', 'training', 'train');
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
    await game.isMarked('again');
    // The keyboard still works after it.
    await page.keyboard.press('ArrowDown');
    await game.isMarked('play');
  });

  test('keeps the choice while the water covers it', async ({ page }) => {
    const game = new Game(page);
    await game.openWithHeldClock();
    await page.keyboard.press('Enter');
    await expect(page.locator('.menu-cover')).toHaveCount(1);
    await page.keyboard.press('ArrowDown');
    await game.isMarked('again');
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
          for (const way of levels) {
            await game.goTo(...way);
            for (let i = 0; i < (await game.choices.count()); i++) {
              const id = (await page.locator('.menu-row[data-marked]').getAttribute('data-id')) ?? '';
              expect.soft(await problemsOf(page), [...way.slice(0, -1), id].join(' ')).toEqual([]);
              await page.keyboard.press('ArrowDown');
            }
          }
        });
      });
    }
  }
});

/** One line of each level. */
const levels = [
  ['again'],
  ['play', 'arcade'],
  ['play', 'arcade', 'climb', 'climb-add-sub'],
  ['play', 'arcade', 'sprint', 'sprint-light'],
  ['play', 'training', 'train'],
  ['evolution', 'levels'],
  ['system', 'settings'],
  ['system', 'settings', 'image'],
  ['system', 'settings', 'image', 'theme'],
  ['system', 'settings', 'audio', 'sound'],
  ['system', 'settings', 'language', 'locale'],
  ['system', 'history', 'export'],
];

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
    const texts = '.start h1, .menu-path, .menu-name, .menu-row[data-marked] .menu-about, .menu-row[data-marked] .menu-value, .menu-now, .menu-plate, .menu-keys';
    for (const element of document.querySelectorAll(texts)) inside(element);

    // In its own measures the panel is straight, whatever the tilt.
    main.style.transform = 'none';
    const bar = document.querySelector('.menu-bar')?.getBoundingClientRect();
    const chosen = document.querySelector('.menu-row[data-marked]') as HTMLElement;
    const box = main.getBoundingClientRect();
    const isSettings = document.querySelector('.start[data-values]') !== null;
    // Straight, the bar of the settings ends before an edge that leans.
    if (!bar || (isSettings ? bar.right > box.right + 1.5 : Math.abs(bar.right - box.right - 1) > 0.5)) problems.push('the bar ends out of the edge');
    if (!bar || Math.abs(bar.top - (main.querySelector('.menu-list') as HTMLElement).getBoundingClientRect().top - chosen.offsetTop) > 1) problems.push('the bar is not on the choice');
    // With straight letters the top of the bar rises to the right, as in the band of the question.
    const climb = parseFloat(getComputedStyle(chosen).paddingTop);
    if (climb > 0 !== (document.documentElement.dataset.tilt === 'frame' && !isSettings)) problems.push('the top of the bar has another shape');
    for (const element of chosen.querySelectorAll('.menu-name, .menu-about, .menu-value')) {
      const range = document.createRange();
      range.selectNodeContents(element);
      const text = range.getBoundingClientRect();
      if (bar && (text.right > bar.right - innerWidth * 0.032 || text.top < bar.top + climb || text.bottom > bar.bottom)) problems.push(`${element.textContent} leaves the bar`);
    }
    main.style.transform = '';
    return problems;
  });
}
