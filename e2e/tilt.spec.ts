import type { Page } from '@playwright/test';
import { tilts, type Tilt } from '../src/ui/theme/tilts';
import { banded } from '../tests/themes';
import { expect, test } from './fixtures';
import { Game } from './game';
import { brokenTexts, freeAxeFromHeldClock, seriousProblems } from './inspect';
import { visitScreens } from './screens';
import { runAt, TrainingGame } from './trainingGame';

/** The whole game with the themes of the tests. */
const address = 'e2e/themes/';
const picker = (page: Page) => page.getByLabel('Angle');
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
  await expect(picker(page)).toHaveCount(0);
  await expect(root(page)).not.toHaveAttribute('data-tilt');

  await page.getByLabel('Theme').selectOption({ label: 'Banded' });
  await expect(picker(page).locator('option')).toHaveText(['4°', '10°', 'Straight numbers', 'All straight']);
  await expect(picker(page)).toHaveValue('deg4');
  await expect(root(page)).toHaveAttribute('data-tilt', 'deg4');

  await picker(page).selectOption({ label: '10°' });
  await expect(root(page)).toHaveAttribute('data-tilt', 'deg10');
  await page.reload();
  await expect(picker(page)).toHaveValue('deg10');
  expect(await seen()).toEqual(['deg10']);

  await page.getByLabel('Theme').selectOption({ label: 'Mix' });
  await expect(picker(page)).toHaveCount(0);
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
    await expect(page.getByLabel('Theme')).toHaveValue('banded');
    await expect(picker(page)).toHaveCount(0);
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
          expect.soft(await problemsOf(page), screen).toEqual([]);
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
        expect(await problemsOf(page)).toEqual([]);
        await game.answer('wrong');
        expect(await problemsOf(page)).toEqual([]);
      });
    }
  });
}

/**
 * The texts whole on the screen, and what is on a band inside it: before its tip, not over the keys and
 * not under the corners. The band is measured without the turn, which moves it and its text together.
 */
async function problemsOf(page: Page): Promise<string[]> {
  const onBands = await page.evaluate(() => {
    const stage = document.querySelector<HTMLElement>('.run-stage');
    if (stage === null) return [];
    const problems: string[] = [];
    const inkOf = (element: Element) => {
      const range = document.createRange();
      // Beside the digits there is a text only for screen readers, with a width of its own.
      range.selectNodeContents(element.querySelector(':scope > .digits') ?? element);
      return range.getBoundingClientRect();
    };
    const corner = Math.max(...[...document.querySelectorAll('.run-corner > *')].map((element) => inkOf(element).bottom));
    const below = document.querySelector('.run-help') ?? document.querySelector('.run-keys');
    const floor = below?.getBoundingClientRect().top ?? innerHeight;
    for (const selector of ['.run-question', '.run-answer', '.run-note']) {
      const element = document.querySelector(selector);
      if (!element?.textContent) continue;
      const { top, bottom } = inkOf(element);
      if (top < corner - 1) problems.push(`${selector} is under the corners`);
      if (bottom > floor + 1) problems.push(`${selector} is over the keys`);
    }
    // The upper right end of the first band, where the turn takes it, against the points.
    const question = document.querySelector<HTMLElement>('.run-question');
    const points = document.querySelector('.run-points');
    if (question && points) {
      const { transform, transformOrigin } = getComputedStyle(stage);
      const { right, top } = getComputedStyle(question, '::before');
      const [x = 0, y = 0] = transformOrigin.split(' ').map(parseFloat);
      const place = { x: stage.clientWidth - parseFloat(right) - x, y: question.offsetTop + parseFloat(top) - y };
      const end = new DOMMatrix(transform).transformPoint(place);
      const area = stage.getBoundingClientRect();
      const middle = { x: area.left + area.width / 2, y: area.top + area.height / 2 };
      // The turn keeps the middle of the box only when it is also the origin, so it is found again.
      const center = new DOMMatrix(transform).transformPoint({ x: stage.clientWidth / 2 - x, y: stage.clientHeight / 2 - y });
      const endX = middle.x + end.x - center.x;
      const endY = middle.y + end.y - center.y;
      const text = inkOf(points);
      if (!(endX < text.left || endY > text.bottom)) problems.push(`the band is under the points: ${endX}, ${endY}`);
    }
    stage.style.transform = 'none';
    for (const selector of ['.run-question', '.run-answer']) {
      const element = document.querySelector(selector) as HTMLElement;
      const tip = element.getBoundingClientRect().right - parseFloat(getComputedStyle(element, '::after').right);
      const lean = document.documentElement.dataset.tilt === 'frame' ? element.getBoundingClientRect().height * 0.45 : 0;
      if (element.textContent && inkOf(element).right > tip - lean) problems.push(`${selector} passes its band`);
    }
    stage.style.transform = '';
    return problems;
  });
  // The box around a turned text is larger than the text, and touches its neighbors.
  const turned = (await brokenTexts(page)).filter((problem) => !problem.includes(' is over '));
  const setTurn = (value: string) =>
    page.evaluate((transform) => {
      const stage = document.querySelector<HTMLElement>('.run-stage');
      if (stage) stage.style.transform = transform;
    }, value);
  await setTurn('none');
  const straight = await brokenTexts(page);
  await setTurn('');
  return [...turned, ...straight, ...onBands];
}
