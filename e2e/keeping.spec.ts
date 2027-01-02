import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { Game } from './game';
import { bandProblems, brokenTexts, freeAxeFromHeldClock, seriousProblems, textsOverWater } from './inspect';
import { english, portuguese } from './texts';
import { tools, type Tool } from '../src/core/engine/tools';
import { runAt, storedTraining, TrainingGame } from './trainingGame';

const { text } = english;
const row = (page: Page) => page.locator('.run-places');
const kept = (page: Page) => row(page).getByRole('button');
/** The digits in the field. */
const typed = (page: Page) => page.locator('.run-answer');

async function openAt(game: TrainingGame, level: Parameters<typeof runAt>[0], answers = 3): Promise<void> {
  await game.openWithHeldClock();
  await game.importRun(runAt(level, answers));
  await game.goToTraining();
}

/** Answers directly until a question of the level comes: the others can have fewer places. */
async function untilLevel(game: TrainingGame, places: number, operator = ''): Promise<void> {
  for (let i = 0; i < 20; i++) {
    const question = await game.question();
    const digits = Math.max(...(question.match(/\d+/g) ?? []).map(({ length }) => length));
    if (question.includes(operator) && digits === Math.max(places, 1)) return;
    await game.give('right');
  }
  throw new Error(`No question with ${places} places`);
}

const toolBox = (page: Page, tool: Tool, texts = english) => page.getByRole('checkbox', { name: texts.text(`tool.${tool}`) });

/** Before a run, with these and no other. */
async function choose(game: TrainingGame, ...wanted: Tool[]): Promise<void> {
  // For a moment, the screen ignores a press.
  await game.wait(1000);
  for (const tool of tools) await toolBox(game.page, tool, game.texts).setChecked(false, { force: true });
  for (const tool of wanted) await toolBox(game.page, tool, game.texts).setChecked(true, { force: true });
}

async function keep(page: Page, ...numbers: number[]): Promise<void> {
  for (const number of numbers) {
    await page.keyboard.type(String(number));
    await page.keyboard.press('Space');
  }
}

/** The numbers kept in each answer of the last run that was stored. */
async function storedNumbers(page: Page): Promise<(number[] | undefined)[]> {
  const run = (await storedTraining(page)).toSorted((a, b) => (a.endedAt ?? 0) - (b.endedAt ?? 0)).at(-1);
  const answers = (run?.answers ?? []) as { attempt: { kept?: { value: number; tool: string }[] } }[];
  return answers.map(({ attempt }) => attempt.kept?.map(({ value }) => value));
}

test('keeps with Space, takes off, clears and brings back, and only Enter answers', async ({ page }) => {
  const game = new TrainingGame(page);
  await openAt(game, 'add_carry_2d');
  await expect(game.home).toContainText(text('training.keepHow'));
  await game.train();
  await untilLevel(game, 2);

  await keep(page, 70, 15);
  await expect(kept(page)).toHaveText(['70', '15']);
  await expect(typed(page)).toHaveText('');
  // Full: the number stays in the field.
  await keep(page, 8);
  await expect(kept(page)).toHaveCount(2);
  await expect(typed(page)).toHaveText('8');
  await expect(game.run).not.toHaveAttribute('data-moment');

  await page.keyboard.press('Backspace');
  await page.keyboard.press('Backspace');
  await expect(kept(page)).toHaveText(['70']);
  await expect(typed(page)).toHaveText('15');
  await page.keyboard.press('Space');
  await page.keyboard.press('Delete');
  await expect(kept(page)).toHaveText(['70']);
  await keep(page, 9);
  await kept(page).first().click();
  await expect(kept(page)).toHaveText(['9']);
  await page.keyboard.press('l');
  await expect(kept(page)).toHaveCount(0);

  // On the number keys.
  await page.keyboard.type('60');
  await page.keyboard.press('NumpadAdd');
  await page.keyboard.type('7');
  await page.keyboard.press('NumpadAdd');
  await expect(kept(page)).toHaveText(['60', '7']);
  await page.keyboard.press('NumpadSubtract');
  await expect(kept(page)).toHaveText(['60']);
  await page.keyboard.press('NumpadMultiply');
  await expect(kept(page)).toHaveCount(0);

  await game.give('right');
  await expect.poll(async () => (await storedNumbers(page)).at(-1)).toEqual([70, 15, 15, 9, 60, 7]);
  await game.question();
  await game.leave();
  await expect(game.end).toContainText(text('training.kept', { count: 1 }));
});

test('takes up to two tools, and remembers them', async ({ page }) => {
  const game = new TrainingGame(page);
  await openAt(game, 'add_carry_2d');
  const chosen = async () => {
    const states = await Promise.all(tools.map(async (tool) => ((await toolBox(page, tool).isChecked()) ? [tool] : [])));
    return states.flat();
  };
  expect(await chosen()).toEqual(['places']);
  await choose(game, 'rounding', 'places');
  expect(await chosen()).toEqual(['places', 'rounding']);
  // The oldest one leaves.
  await toolBox(page, 'line').focus();
  await page.keyboard.press('Space');
  expect(await chosen()).toEqual(['places', 'line']);
  await expect(game.home).toContainText(text('training.tools', { count: 2, max: 2 }));

  await game.reload();
  await game.goToTraining();
  expect(await chosen()).toEqual(['places', 'line']);

  await choose(game);
  await game.train();
  await expect(row(page)).toHaveCount(0);
  await keep(page, 7);
  await expect(typed(page)).toHaveText('7');
  await game.leave();
  await game.train('training.again');
  await expect(row(page)).toHaveCount(0);
});

test('changes the tool with a key or a click, empties the sketch and stores every number with its tool', async ({ page }) => {
  const game = new TrainingGame(page);
  await openAt(game, 'add_carry_2d');
  await choose(game, 'line', 'rounding');
  await game.train();
  const inUse = (tool: Tool) => expect(game.run).toHaveAttribute('data-tool', tool);
  await inUse('line');
  await keep(page, 77, 85);
  await expect(kept(page)).toHaveText(['77', '85']);
  await page.keyboard.type('8');
  await page.keyboard.press('t');
  await inUse('rounding');
  await expect(kept(page)).toHaveCount(0);
  await expect(typed(page)).toHaveText('8');
  await page.keyboard.press('Backspace');
  await keep(page, 87, 2);
  await expect(kept(page)).toHaveText(['87', '2']);
  await page.keyboard.press('NumpadDivide');
  await inUse('line');
  const swap = page.locator('.run-tools');
  await swap.click();
  await inUse('rounding');
  await swap.focus();
  await page.keyboard.press('Enter');
  await inUse('line');

  await game.give('right');
  const stored = async () => {
    const run = (await storedTraining(page)).toSorted((a, b) => (a.endedAt ?? 0) - (b.endedAt ?? 0)).at(-1);
    return ((run?.answers ?? []) as { attempt: { kept?: unknown } }[]).at(-1)?.attempt.kept;
  };
  await expect.poll(stored).toEqual([
    { value: 77, tool: 'line' },
    { value: 85, tool: 'line' },
    { value: 87, tool: 'rounding' },
    { value: 2, tool: 'rounding' },
  ]);
  // The next question goes on with it.
  await game.question();
  await inUse('line');
});

test('takes only one number off the line with a double click, although the others move', async ({ page }) => {
  const game = new TrainingGame(page);
  await openAt(game, 'add_carry_2d');
  await choose(game, 'line');
  await game.train();
  await expect(page.locator('.run-tools')).toHaveCount(0);
  await keep(page, 200, 201, 202, 203);
  await kept(page).first().dblclick();
  await expect(kept(page)).toHaveText(['201', '202', '203']);
});

test('says after a mistake which tool goes with the shortcut', async ({ page }) => {
  const game = new TrainingGame(page);
  await openAt(game, 'mul_near_base_2d');
  await game.train();
  // Not a warm-up, which can be known by heart.
  for (let i = 0; i < 20 && !/^\d\d × \d\d$/.test(await game.question()); i++) await game.give('right');
  await game.answer('wrong');
  const names = tools.map((tool) => text('help.tool', { tool: { key: `tool.${tool}`, values: {} } }));
  expect(names).toContain(await page.locator('.mistake-tool').textContent());
});

test('leaves the other numbers in place, so a double click takes only one off', async ({ page }) => {
  const game = new TrainingGame(page);
  await openAt(game, 'add_carry_2d');
  await game.train();
  await untilLevel(game, 2);
  await keep(page, 70, 15);
  const place = await kept(page).last().boundingBox();
  await kept(page).first().dblclick();
  await expect(kept(page)).toHaveText(['15']);
  expect(await kept(page).boundingBox()).toEqual(place);
});

test('hides the numbers with the row in a small window, and never brings back one that is not seen', async ({ page }) => {
  const game = new TrainingGame(page);
  await openAt(game, 'add_carry_2d');
  await game.train();
  await untilLevel(game, 2);
  await keep(page, 70);
  await page.setViewportSize({ width: 700, height: 800 });
  await expect(row(page)).toHaveCount(0);
  await page.keyboard.press('Backspace');
  await expect(typed(page)).toHaveText('');
  await page.setViewportSize({ width: 1280, height: 800 });
  await expect(kept(page)).toHaveText(['70']);
});

test('does not say that a kept number is the answer, and a wrong Enter is a mistake', async ({ page }) => {
  const game = new TrainingGame(page);
  await openAt(game, 'add_carry_3d');
  await game.train();
  // The seed changes, and a warm-up can be a subtraction.
  await untilLevel(game, 3, ' + ');
  const [left = 0, right = 0] = (await game.question()).split(' + ').map(Number);
  await keep(page, left + right);
  await expect(game.run).not.toHaveAttribute('data-moment');
  await expect(kept(page)).toHaveText([String(left + right)]);
  expect(await game.answer('wrong')).toBe('miss');
  await expect(kept(page)).toBeDisabled();
  await expect(game.button('help.continue')).toBeVisible();
});

test('takes one number off with the keyboard, and the next Enter answers', async ({ page }) => {
  const game = new TrainingGame(page);
  await openAt(game, 'add_carry_2d');
  await game.train();
  await untilLevel(game, 2);
  await keep(page, 70, 15);
  await kept(page).first().focus();
  await page.keyboard.press('Space');
  await expect(kept(page)).toHaveText(['15']);
  await game.type(1);
  await page.keyboard.press('Enter');
  await expect(game.run).toHaveAttribute('data-moment', 'miss');
  await expect(kept(page)).toHaveText(['15']);
});

test('has no places in a question of one digit, and moves nothing for it', async ({ page }) => {
  const game = new TrainingGame(page);
  await openAt(game, 'mul_table_6_9');
  await game.train();
  await untilLevel(game, 0);
  const top = () => typed(page).evaluate((element) => element.getBoundingClientRect().top);
  const before = await top();
  await keep(page, 5);
  await expect(typed(page)).toHaveText('5');
  await page.keyboard.press('Backspace');
  await untilLevel(game, 2);
  expect(await top()).toBeCloseTo(before, 0);
  await keep(page, 50);
  expect(await top()).toBeCloseTo(before, 0);
});

test('does not exist in the Climb, the Sprint and the placement test', async ({ page }) => {
  const game = new TrainingGame(page);
  await game.openWithHeldClock();
  const isWithout = async () => {
    await expect(row(page)).toHaveCount(0);
    await keep(page, 7);
    await expect(typed(page)).toHaveText('7');
  };
  await game.play();
  await isWithout();
  await page.keyboard.press('Escape');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await new Game(page).isEnded().catch(() => undefined);
  await game.goToStart();

  await game.goTo('play', 'arcade', 'sprint', 'sprint-light');
  await game.play();
  await isWithout();
  await page.reload();
  await game.isReady();

  await game.goToTraining();
  await game.press('training.takeTest');
  await game.press('placement.start');
  await game.question();
  await isWithout();
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test('the Training is as it was', async ({ page }) => {
    const game = new TrainingGame(page, english, 'touch');
    await openAt(game, 'add_carry_2d');
    await expect(game.home).not.toContainText(text('training.keepHow'));
    await expect(page.getByRole('checkbox')).toHaveCount(0);
    await game.train();
    await expect(row(page)).toHaveCount(0);
    expect(await game.answer('wrong')).toBe('miss');
    await expect(page.locator('.mistake-help')).toBeVisible();
    await expect(page.locator('.mistake-tool')).toHaveCount(0);
    await game.goOn();
    // For a moment, the keys ignore a tap: it could be the second one on the button to go on.
    await game.wait(1000);
    expect(await game.give('right')).toBe('hit');
  });
});

for (const tilt of ['frame', 'deg4', 'deg10', 'straight', null]) {
  for (const viewport of [{ width: 1280, height: 800 }, { width: 1920, height: 1080 }, { width: 1366, height: 600 }, { width: 800, height: 500 }]) {
    test.describe(`${tilt ?? 'without bands'} at ${viewport.width}x${viewport.height}`, () => {
      test.use({ viewport, locale: 'pt-BR', contextOptions: { reducedMotion: 'reduce' } });

      for (const [chosen, slots] of [['places', 3], ['rounding', 2]] as const) {
      test(`fits every number of ${chosen === 'places' ? 'Places' : 'Line and Rounding'} between the question and the answer`, async ({ page }) => {
        await page.addInitScript((saved) => {
          localStorage.setItem('carry-one.theme', saved === null ? 'mix' : 'blue');
          if (saved !== null) localStorage.setItem('carry-one.tilt', saved);
        }, tilt);
        const game = new TrainingGame(page, portuguese);
        await openAt(game, 'add_carry_3d');
        await freeAxeFromHeldClock(page);
        expect(await brokenTexts(page)).toEqual([]);
        const isWhole = async (step: string) => {
          if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${tilt}-${viewport.width}-${step}.png` });
          const hasBands = tilt !== null && viewport.height >= 600;
          expect.soft(await (hasBands ? bandProblems(page) : brokenTexts(page)), step).toEqual([]);
          // The box around a turned text is larger than its plate.
          if (hasBands && (tilt === 'frame' || tilt === 'straight')) expect.soft(await textsOverWater(page), step).toEqual([]);
          expect.soft((await seriousProblems(page)).problems, step).toEqual([]);
        };
        await choose(game, 'line', chosen);
        expect((await seriousProblems(page)).problems).toEqual([]);
        await game.train();
        await untilLevel(game, 3);
        if (chosen === 'rounding') {
          await isWhole('line empty');
          await keep(page, 8888, 8889, 8890, 8891);
          await isWhole('line full');
          await page.keyboard.press('t');
        }
        await isWhole(`${chosen} empty`);
        await keep(page, ...Array.from({ length: slots }, () => 8888));
        await isWhole(`${chosen} full`);
        await game.answer('wrong');
        await isWhole(`${chosen} miss`);
      });
      }
    });
  }
}
