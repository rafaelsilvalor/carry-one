import type { Page } from '@playwright/test';
import blue from '../themes/blue.json' with { type: 'json' };
import { tilts, type Tilt } from '../src/ui/theme/tilts';
import { credits } from '../src/ui/credits/credits';
import { expect, test } from './fixtures';
import { Game } from './game';
import { bandProblems, brokenTexts, freeAxeFromHeldClock, seriousProblems } from './inspect';
import { visitScreens } from './screens';
import { runAt, TrainingGame } from './trainingGame';

test.use({ chosenTheme: 'blue' });

/** With what the person chose before. A later visit keeps what changed since. */
async function choose(page: Page, saved: { tilt?: Tilt; motion?: string } = {}): Promise<void> {
  await page.addInitScript(({ tilt, motion }) => {
    if (localStorage.getItem('carry-one.chosen') !== null) return;
    localStorage.setItem('carry-one.chosen', 'yes');
    if (tilt !== undefined) localStorage.setItem('carry-one.tilt', tilt);
    if (motion !== undefined) localStorage.setItem('carry-one.motion', motion);
  }, saved);
}

/** The water at the top of the screen and the stripe on the right, as they are now. */
async function picturesOf(page: Page): Promise<{ water: string; stripe: string }> {
  return page.locator('canvas.water').evaluate((canvas: HTMLCanvasElement) => {
    const { width, height } = canvas;
    const part = (x: number, y: number, w: number, h: number) => {
      const copy = document.createElement('canvas');
      [copy.width, copy.height] = [w, h];
      copy.getContext('2d')?.drawImage(canvas, -x, -y);
      return copy.toDataURL();
    };
    return { water: part(0, 0, width * 0.7, height * 0.1), stripe: part(width * 0.86, height * 0.15, width * 0.14, height * 0.6) };
  });
}

test.describe('in Mix', () => {
  test.use({ chosenTheme: 'mix' });

  test('has no motion to choose, until the person chooses Blue, which starts with straight numbers', async ({ page }) => {
    const game = new Game(page);
    await game.open();
    await expect(page.getByLabel('Motion')).toHaveCount(0);
    await expect(page.locator('canvas.water')).toHaveCount(0);
    await page.getByLabel('Theme').focus();
    await page.getByLabel('Theme').selectOption({ label: 'Blue' });
    // The options stay on the screen, with the focus where it was.
    await expect(page.getByLabel('Theme')).toBeFocused();
    await expect(page.getByLabel('Angle')).toHaveValue(blue.shape.tilts[0] as string);
    await expect(page.getByLabel('Angle')).toHaveValue('frame');
    await expect(page.getByLabel('Motion')).toHaveValue('full');
    await expect(page.locator('canvas.water')).toHaveCount(1);
  });
});

for (const { name, motion, water, stripe } of [
  { name: 'moves with a question open', motion: 'full water constants', water: true, stripe: true },
  { name: 'can stop only the water in questions', motion: 'full constants', water: false, stripe: true },
  { name: 'can stop only the constants in questions', motion: 'full water', water: true, stripe: true },
  { name: 'can stop both in questions', motion: 'full', water: false, stripe: false },
  { name: 'can be still', motion: 'still water constants', water: false, stripe: false },
]) {
  test(`${name}`, async ({ page }) => {
    await choose(page, { motion });
    const game = new Game(page);
    await game.openWithHeldClock();
    await game.play();
    // What was moving before the question slows down first.
    await game.wait(3000);
    const before = await picturesOf(page);
    await game.wait(1000);
    const after = await picturesOf(page);
    expect(after.water !== before.water).toBe(water);
    expect(after.stripe !== before.stripe).toBe(stripe);
  });
}

test('stops the water as the next question comes, even right after a very fast hit', async ({ page }) => {
  await choose(page, { motion: 'full' });
  const game = new Game(page);
  await game.openWithHeldClock();
  await game.play();
  await game.answer('right');
  await game.question();
  await game.wait(50);
  const before = await picturesOf(page);
  await game.wait(500);
  expect(await picturesOf(page)).toEqual(before);
});

test('keeps the stripe on the edge of the bands while a tall help pushes them', async ({ page }) => {
  await page.setViewportSize({ width: 800, height: 600 });
  await choose(page, { motion: 'still' });
  const game = new TrainingGame(page);
  await game.openWithHeldClock();
  await game.importRun(runAt('chain_3step', 15));
  await game.goToTraining();
  await game.train();
  const markAt = () => page.locator('.water-edge').first().evaluate((mark) => mark.getBoundingClientRect().left);
  const [mark, question] = [await markAt(), await picturesOf(page)];
  await game.answer('wrong');
  await game.press('help.steps');
  await game.wait(200);
  const withHelp = await picturesOf(page);
  expect(await markAt()).not.toBeCloseTo(mark, 0);
  expect(withHelp.stripe).not.toBe(question.stripe);
  // Measured again, it stays where it was.
  await page.evaluate(() => dispatchEvent(new Event('resize')));
  await game.wait(200);
  expect(await picturesOf(page)).toEqual(withHelp);
});

test('keeps the choice of motion for the next visit', async ({ page }) => {
  await choose(page);
  const game = new Game(page);
  await game.open();
  await game.openSettings();
  await page.getByLabel('Motion').selectOption({ label: 'Soft' });
  await page.getByLabel('Constants move in questions').uncheck();
  await game.reload();
  await game.openSettings();
  await expect(page.getByLabel('Motion')).toHaveValue('soft');
  await expect(page.getByLabel('Water moves in questions')).toBeChecked();
  await expect(page.getByLabel('Constants move in questions')).not.toBeChecked();
});

test('marks a very fast hit, and says nothing about why', async ({ page }) => {
  await choose(page);
  const game = new Game(page);
  await game.openWithHeldClock();
  await game.play();
  await game.answer('right');
  await expect(game.run).toHaveAttribute('data-great');
  await expect(game.run.locator('.run-note .sr-only')).toHaveText(/^\+\d+$/);
  await game.question();
  await page.clock.fastForward(8000);
  await game.answer('right');
  await expect(game.run).not.toHaveAttribute('data-great');
  await game.question();
  await game.answer('wrong');
  await expect(game.run).not.toHaveAttribute('data-great');
});

test('turns a constant into a credit on the result, without a limit, and never in a run', async ({ page }) => {
  await choose(page);
  // Thousands of frames pass here. The constants also work in a browser without WebGL.
  await page.addInitScript(() => {
    const getContext = HTMLCanvasElement.prototype.getContext as (this: HTMLCanvasElement, kind: string) => RenderingContext | null;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, kind: string) {
      return kind === 'webgl' ? null : getContext.call(this, kind);
    } as typeof HTMLCanvasElement.prototype.getContext;
  });
  const game = new Game(page);
  await game.openWithHeldClock();
  await game.play();
  await clickAlongTheStripe(page);
  await expect(page.locator('.water-names')).toHaveCount(0);
  await game.playUntilThirdMistake(1);

  // The result ignores a press that comes too early.
  await game.wait(1000);
  const names = page.locator('.water-names a');
  await clickAlongTheStripe(page);
  await expect.poll(() => names.count()).toBeGreaterThan(3);
  const shown = await names.locator('strong').allTextContents();
  expect(credits.map(({ work }) => work)).toEqual(expect.arrayContaining(shown));
  await expect(names.first()).toHaveAttribute('rel', 'noopener');

  // They climb to the end of the screen, and then they are gone.
  const count = await names.count();
  await game.wait(300);
  await expect(names).toHaveCount(count);
  for (let i = 0; i < 8 && (await names.count()) > 0; i++) await game.wait(5000);
  await expect(names).toHaveCount(0);
});

/** Clicks everywhere on the stripe, above what is at the bottom. */
async function clickAlongTheStripe(page: Page): Promise<void> {
  for (let y = 100; y < 640; y += 40) {
    for (let x = 1140; x < 1280; x += 40) await page.mouse.click(x, y);
  }
}

test.describe('with less motion on the device', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } });

  test('starts still, and moves when the person asks for it', async ({ page }) => {
    await choose(page);
    const game = new Game(page);
    await game.open();
    await game.openSettings();
    await expect(page.getByLabel('Motion')).toHaveValue('still');
    await expect(page.getByLabel('Water moves in questions')).toHaveCount(0);
    await page.getByLabel('Motion').selectOption({ label: 'Soft' });
    await expect(page.getByLabel('Water moves in questions')).toBeChecked();
  });

  for (const tilt of ['frame', 'straight'] as const) {
    test(`puts every text on something opaque with ${tilt}`, async ({ page }) => {
      await choose(page, { tilt });
      const game = new Game(page);
      await game.openWithHeldClock();
      await visitScreens(game, async (screen) => {
        if ((await page.locator('canvas.water').count()) === 0 || (await page.locator('.run-shout, dialog[open]').count()) > 0) return;
        expect.soft(await textsOverWater(page), screen).toEqual([]);
      });
    });
  }

  for (const { width, height, tilt } of [
    { width: 800, height: 600, tilt: 'deg10' },
    { width: 1366, height: 641, tilt: 'frame' },
    { width: 1920, height: 1080, tilt: 'deg4' },
  ] as const) {
    test(`has the water, and every text whole, around the Training and the placement test at ${width}x${height}`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await choose(page, { tilt });
      const game = new TrainingGame(page);
      await game.openWithHeldClock();
      const inspect = async (screen: string) => {
        await game.wait(200);
        await expect(page.locator('canvas.water'), screen).toHaveCount(1);
        expect.soft(await brokenTexts(page), screen).toEqual([]);
        expect.soft(await textsOverWater(page), screen).toEqual([]);
      };
      await game.goToTraining();
      await inspect('before the first run');
      await game.press('training.takeTest');
      await inspect('introduction of the test');
      await game.play();
      await game.wait(1000);
      for (let i = 0; i < 5; i++) await game.answer(i < 3 ? 'right' : 'wrong');
      await game.wait(3000);
      await expect(page.locator('.placement-end')).toBeVisible();
      await inspect('end of the test');
    });
  }

  for (const { width, height, leans } of [
    { width: 800, height: 600, leans: ['frame', 'deg10'] },
    { width: 1280, height: 600, leans: ['frame', 'deg10'] },
    { width: 1280, height: 800, leans: tilts },
    { width: 1920, height: 1080, leans: ['frame', 'deg4'] },
  ] as const) {
    test.describe(`at ${width}x${height}`, () => {
      test.use({ viewport: { width, height } });

      for (const tilt of leans) {
        test(`shows every screen of the Climb whole with ${tilt}`, async ({ page }) => {
          await choose(page, { tilt });
          const game = new Game(page);
          await game.openWithHeldClock();
          await freeAxeFromHeldClock(page);
          await visitScreens(game, async (screen) => {
            expect.soft(await bandProblems(page), screen).toEqual([]);
            expect.soft((await seriousProblems(page)).problems, screen).toEqual([]);
          });
        });

        test(`shows the Training, its help and its end whole with ${tilt}`, async ({ page }) => {
          await choose(page, { tilt });
          const game = new TrainingGame(page);
          await game.openWithHeldClock();
          await game.importRun(runAt('chain_3step', 15));
          await game.goToTraining();
          await game.train();
          await game.question();
          expect(await bandProblems(page)).toEqual([]);
          await game.answer('wrong');
          expect(await bandProblems(page)).toEqual([]);
          await game.goOn();
          await game.question();
          await game.leave();
          await expect(game.end).toBeVisible();
          expect(await bandProblems(page)).toEqual([]);
          expect(await textsOverWater(page)).toEqual([]);
        });
      }
    });
  }
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 375, height: 667 } });

  test('can be played, without water', async ({ page }) => {
    await choose(page);
    const game = new Game(page);
    await game.openWithHeldClock();
    await expect(page.getByLabel('Motion')).toHaveCount(0);
    await visitScreens(game, async (screen) => {
      await expect(page.locator('canvas.water'), screen).toHaveCount(0);
      expect.soft(await brokenTexts(page), screen).toEqual([]);
    });
  });
});

/**
 * The texts with some water between their letters. The water gets a color that nothing else has, so what
 * is measured is what the person sees, whoever draws the plate.
 */
async function textsOverWater(page: Page): Promise<string[]> {
  const style = await page.addStyleTag({
    content: 'canvas.water { visibility: hidden } main { background: #00ff00 !important } main * { color: transparent !important }',
  });
  const picture = (await page.screenshot({ animations: 'disabled' })).toString('base64');
  await style.evaluate((element) => (element as HTMLStyleElement).remove());
  return page.evaluate(async (data) => {
    const image = new Image();
    image.src = `data:image/png;base64,${data}`;
    await image.decode();
    const canvas = new OffscreenCanvas(image.width, image.height);
    const context = canvas.getContext('2d');
    if (context === null) throw new Error('No canvas');
    context.drawImage(image, 0, 0);
    const found: string[] = [];
    const walker = document.createTreeWalker(document.querySelector('main') as Element, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const node = walker.currentNode;
      if (!node.textContent?.trim() || node.parentElement?.closest('.sr-only')) continue;
      const range = document.createRange();
      range.selectNodeContents(node);
      for (const { left, top, width, height } of range.getClientRects()) {
        // A line is taller than its letters.
        const [y, tall] = [Math.round(top + height * 0.2), Math.round(height * 0.6)];
        if (width < 1 || tall < 1 || y < 0 || y + tall > image.height) continue;
        const { data: pixels } = context.getImageData(Math.round(left), y, Math.max(1, Math.round(width)), tall);
        for (let i = 0; i < pixels.length; i += 4) {
          if ((pixels[i] ?? 0) < 60 && (pixels[i + 1] ?? 0) > 200 && (pixels[i + 2] ?? 0) < 60) {
            found.push(node.textContent);
            break;
          }
        }
      }
    }
    return found;
  }, picture);
}
