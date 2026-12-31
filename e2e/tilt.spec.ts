import type { Page } from '@playwright/test';
import { tilts, type Tilt } from '../src/ui/theme/tilts';
import { banded } from '../tests/themes';
import { expect, test } from './fixtures';
import { Game } from './game';
import { bandProblems, freeAxeFromHeldClock, seriousProblems } from './inspect';
import { visitScreens } from './screens';
import { runAt, TrainingGame } from './trainingGame';

/** The whole game with the themes of the tests. */
const address = 'e2e/themes/';
const root = (page: Page) => page.locator('html');

/** Opens with the theme of the bands already chosen, and with a tilt if there is one. */
async function choose(page: Page, tilt?: Tilt): Promise<void> {
  await page.addInitScript((saved) => {
    localStorage.setItem('carry-one.theme', 'banded');
    if (saved !== undefined) localStorage.setItem('carry-one.tilt', saved);
  }, tilt);
}

/** The look of every stored entry, the Climbs first. */
function storedLooks(page: Page): Promise<unknown[]> {
  return page.evaluate(async () => {
    const resultOf = <T>(request: IDBRequest<T>) =>
      new Promise<T>((resolve, reject) => {
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(new Error('The database failed'));
      });
    const database = await resultOf(indexedDB.open('carry-one'));
    const looks: unknown[] = [];
    for (const name of ['runs', 'training']) {
      const entries = await resultOf<{ look?: unknown }[]>(database.transaction(name).objectStore(name).getAll());
      looks.push(...entries.map(({ look }) => look));
    }
    database.close();
    return looks;
  });
}

test('leans 4° at first, changes at once and never shows the old one on the next visit', async ({ page }) => {
  // Every tilt that the page has had with the game on it: null is a start drawn before its tilt.
  await page.addInitScript(() => {
    const seen: (string | null)[] = [];
    Object.assign(window, { seen });
    new MutationObserver(() => {
      if (document.querySelector('.screen')) seen.push(document.documentElement.getAttribute('data-tilt'));
    }).observe(document, { attributeFilter: ['data-tilt'], childList: true, subtree: true });
  });
  const seen = () => page.evaluate(() => [...new Set((window as unknown as { seen: string[] }).seen)]);
  const game = new Game(page);
  await game.open(address);
  await game.openSettings('image');
  const angle = game.setting('tilt.label');
  await expect(angle).toHaveCount(0);
  await expect(root(page)).not.toHaveAttribute('data-tilt');

  await game.set('theme.label', 'Banded');
  expect(await game.offers('tilt.label')).toEqual(['4°', '10°', 'Straight numbers', 'All straight']);
  await expect(root(page)).toHaveAttribute('data-tilt', 'deg4');

  await game.set('tilt.label', '10°');
  await expect(root(page)).toHaveAttribute('data-tilt', 'deg10');
  await game.reload();
  await expect(root(page)).toHaveAttribute('data-tilt', 'deg10');
  expect(await seen()).toEqual(['deg10']);

  await game.openSettings('image');
  await expect(angle).toHaveAttribute('aria-valuetext', '10°');
  await game.set('theme.label', 'Mix');
  await expect(angle).toHaveCount(0);
  await expect(root(page)).not.toHaveAttribute('data-tilt');
});

test('keeps in each run what was on the screen when it started', async ({ page }) => {
  const game = new TrainingGame(page);
  await game.openWithHeldClock(address);
  await game.climbRun();
  await expect.poll(() => storedLooks(page)).toEqual([{ theme: 'mix' }]);

  await choose(page, 'frame');
  await game.reload();
  await game.importRun(runAt('add_1d', 15));
  await game.goToTraining();
  await game.train();
  await game.answer('right');
  // Saved after the answer, and again at the end.
  await expect.poll(async () => (await storedLooks(page)).length).toBe(3);
  await game.leave();
  // The first of the Training was imported, and has none.
  const looks = [{ theme: 'mix' }, undefined, { theme: 'banded', tilt: 'frame' }];
  await expect.poll(async () => new Set(await storedLooks(page))).toEqual(new Set(looks));
});

/** The degrees that the numbers turn, and the pixels that the edge of the stripe moves to the left in each one down. */
const axes: Record<Tilt, { turn: number; slope: number }> = {
  deg4: { turn: 4, slope: 0.105 },
  deg10: { turn: 10, slope: 0.2126 },
  frame: { turn: 0, slope: 0.2126 },
  straight: { turn: 0, slope: 0 },
};

for (const tilt of tilts) {
  test(`ends both bands on the edge of the stripe with ${tilt}`, async ({ page }) => {
    await choose(page, tilt);
    const game = new Game(page);
    await game.open(address);
    await game.play();
    const turn = await game.run.locator('.run-stage').evaluate((stage) => {
      const { a, b } = new DOMMatrix(getComputedStyle(stage).transform);
      return (-Math.atan2(b, a) * 180) / Math.PI;
    });
    expect(turn).toBeCloseTo(axes[tilt].turn, 3);

    const picture = (await page.screenshot()).toString('base64');
    const { bands, stripe } = banded.shape;
    const edges = await page.evaluate(findEdges, { picture, tips: [bands.question.end, bands.answer.end], stripe });
    for (const rows of edges) {
      expect(rows.length).toBeGreaterThan(60);
      // One pixel or two mix both colors.
      expect(Math.max(...rows.map(({ gap }) => gap))).toBeLessThanOrEqual(2);
    }
    const [first, last] = [edges[0]?.at(0), edges[1]?.at(-1)];
    if (!first || !last) throw new Error('No edge');
    expect((first.x - last.x) / (last.y - first.y)).toBeCloseTo(axes[tilt].slope, 1.5);
  });
}

/** The colors of one column of the screen, from the top. */
async function columnAt(page: Page, x: number): Promise<number[][]> {
  const picture = (await page.screenshot({ clip: { x, y: 0, width: 1, height: page.viewportSize()?.height ?? 0 } })).toString('base64');
  return page.evaluate(async (data) => {
    const image = new Image();
    image.src = `data:image/png;base64,${data}`;
    await image.decode();
    const canvas = new OffscreenCanvas(image.width, image.height);
    const context = canvas.getContext('2d');
    if (context === null) throw new Error('No canvas');
    context.drawImage(image, 0, 0);
    return Array.from({ length: image.height }, (_, y) => [...context.getImageData(0, y, 1, 1).data.slice(0, 3)]);
  }, picture);
}

const isNear = (a: number[] = [], b: number[] = []) => a.every((part, i) => Math.abs(part - (b[i] ?? 0)) <= 3);

for (const tilt of tilts) {
  for (const height of [800, 777, 723]) {
    test(`shows nothing of the tip along the edges of the bands with ${tilt}, ${height} high`, async ({ page }) => {
      await page.setViewportSize({ width: 1280, height });
      await choose(page, tilt);
      const game = new Game(page);
      await game.open(address);
      await game.play();
      const [from, to] = await page.evaluate(() => {
        const placeOf = (selector: string) => document.querySelector(selector)?.getBoundingClientRect();
        return [(placeOf('.run-corner')?.bottom ?? 0) + 2, (placeOf('.run-keys')?.top ?? 0) - 2];
      });
      const column = (await columnAt(page, 30)).slice(from, to);
      expect(column.length).toBeGreaterThan(400);
      // An edge can mix the colors of its two sides, and has none that is not between them.
      const strange = column.flatMap((color, y) => {
        const [above, below] = [column[y - 2] ?? color, column[y + 2] ?? color];
        const isMixed = color.every((part, i) => part >= Math.min(above[i] ?? 0, below[i] ?? 0) - 3 && part <= Math.max(above[i] ?? 0, below[i] ?? 0) + 3);
        return isMixed ? [] : [`${y}: ${color.join(' ')}`];
      });
      expect(strange).toEqual([]);
    });
  }
}

test('has one straight line over the band of the question and its tip', async ({ page }) => {
  await choose(page, 'frame');
  const game = new Game(page);
  await game.open(address);
  await game.play();
  const { join, top } = await game.run.locator('.run-question').evaluate((question) => {
    const { right, top: above } = getComputedStyle(question, '::before');
    const box = question.getBoundingClientRect();
    return { join: Math.round(box.right - parseFloat(right) - innerWidth * 0.03), top: Math.floor(box.top + parseFloat(above)) };
  });
  // Where the background ends.
  const topAt = async (x: number) => {
    const column = await columnAt(page, x);
    const start = top - 4;
    return column.findIndex((color, y) => y > start && !isNear(color, column[start]));
  };
  const [far, before, after] = [await topAt(join - 212), await topAt(join - 12), await topAt(join + 12)];
  const rise = (far - before) / 200;
  expect(rise).toBeGreaterThan(0.03);
  expect(Math.abs(before - rise * 24 - after)).toBeLessThanOrEqual(1);
});

/** For each tip, the rows of the picture that cross it: where it ends, and how far the stripe is from there. */
async function findEdges({ picture, tips, stripe }: { picture: string; tips: string[]; stripe: string }) {
  const image = new Image();
  image.src = `data:image/png;base64,${picture}`;
  await image.decode();
  const canvas = new OffscreenCanvas(image.width, image.height);
  const context = canvas.getContext('2d');
  if (context === null) throw new Error('No canvas');
  context.drawImage(image, 0, 0);
  const { data } = context.getImageData(0, 0, image.width, image.height);
  const colorAt = (x: number, y: number) => {
    const start = (y * image.width + x) * 4;
    return `#${[...data.slice(start, start + 3)].map((part) => part.toString(16).padStart(2, '0')).join('')}`;
  };
  return tips.map((tip) => {
    const rows: { x: number; y: number; gap: number }[] = [];
    for (let y = 0; y < image.height; y++) {
      const colors = Array.from({ length: image.width }, (_, x) => colorAt(x, y));
      const x = colors.lastIndexOf(tip);
      if (x === -1) continue;
      const next = colors.indexOf(stripe, x);
      rows.push({ x, y, gap: next === -1 ? Infinity : next - x - 1 });
    }
    // At 10° the lower side of the tip rises 7 pixels to the right, so its last rows end before the edge.
    return rows.slice(4, -10);
  });
}

test.describe('with forced colors', () => {
  test.use({ contextOptions: { forcedColors: 'active' } });

  test('still marks the place of the answer', async ({ page }) => {
    await choose(page);
    const game = new Game(page);
    await game.open(address);
    await game.play();
    await expect(game.run.locator('.run-answer')).toHaveCSS('border-bottom-width', '4px');
  });
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 375, height: 667 } });

  test('draws no bands, has no choice, and keeps a run without a tilt', async ({ page }) => {
    await choose(page, 'deg10');
    const game = new TrainingGame(page);
    await game.openWithHeldClock(address);
    await game.openSettings('image');
    await expect(game.setting('theme.label')).toHaveAttribute('aria-valuetext', 'Banded');
    await expect(game.setting('tilt.label')).toHaveCount(0);
    await game.goTo('again');
    await expect(root(page)).not.toHaveAttribute('data-tilt');
    await game.climbRun();
    await expect.poll(() => storedLooks(page)).toEqual([{ theme: 'banded' }]);
  });
});

for (const viewport of [
  { width: 800, height: 600 },
  { width: 1280, height: 600 },
  { width: 1280, height: 800 },
  { width: 1920, height: 1080 },
]) {
  test.describe(`at ${viewport.width}x${viewport.height}`, () => {
    test.use({ viewport, contextOptions: { reducedMotion: 'reduce' } });

    for (const tilt of tilts) {
      test(`shows every screen of the Climb whole with ${tilt}`, async ({ page }) => {
        await choose(page, tilt);
        const game = new Game(page);
        await game.openWithHeldClock(address);
        await freeAxeFromHeldClock(page);
        await visitScreens(game, async (screen) => {
          expect.soft(await bandProblems(page), screen).toEqual([]);
          expect.soft((await seriousProblems(page)).problems, screen).toEqual([]);
        });
      });

      test(`shows the longest question of the Training and its help whole with ${tilt}`, async ({ page }) => {
        await choose(page, tilt);
        const game = new TrainingGame(page);
        await game.openWithHeldClock(address);
        await game.importRun(runAt('chain_3step', 15));
        await game.goToTraining();
        await game.train();
        await game.question();
        expect(await bandProblems(page)).toEqual([]);
        await game.answer('wrong');
        expect(await bandProblems(page)).toEqual([]);
      });
    }
  });
}
