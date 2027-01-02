import addSub from '../scenarios/climb-add-sub.json' with { type: 'json' };
import type { Page } from '@playwright/test';
import type { Question } from '../src/core/engine/question';
import { explain, toolFor } from '../src/core/engine/shortcut';
import { readMistake } from '../src/core/validators/readMistake';
import { pickText } from '../src/ui/i18n/translator';
import { rewrittenPieces, solvedPieces, textOf } from '../src/ui/training/mistakeHelpView';
import { expect, test } from './fixtures';
import { useLetters } from './inspect';
import { english, portuguese } from './texts';
import { fillStorage, freeSpace, holdStorage, numberOf, runAt, scenario, storedTraining, TrainingGame } from './trainingGame';

const { text } = english;
const last = scenario.track.at(-1)?.skill ?? 'add_1d';

/** The start screen with a history where the person is at this level. */
async function openAt(game: TrainingGame, ...run: Parameters<typeof runAt>): Promise<void> {
  await game.openWithHeldClock();
  await game.importRun(runAt(...run));
  await game.goToTraining();
}

test('offers the placement test first to who never trained, and can be started without it', async ({ page }) => {
  const game = new TrainingGame(page);
  await game.openWithHeldClock();
  await game.goToTraining();
  await expect(game.heading).toHaveText(`${text('training.startsAt', { level: 1 })} ${text('skill.add_1d')}`);
  await expect(game.playButton).toHaveText(text('training.takeTest'));
  await expect(game.home).toContainText(text('training.testFirst'));
  await game.train('training.withoutTest');
  await game.leave();
  expect(await storedTraining(page)).toEqual([]);
});

test('goes from the skipped test to a run, and back to the start', async ({ page }) => {
  const game = new TrainingGame(page);
  await game.openWithHeldClock();
  await game.goToTraining();
  await game.press('training.takeTest');
  await expect(page.locator('.placement-intro')).toContainText(text('placement.optional'));
  await game.press('placement.skip');
  await expect(game.playButton).toHaveText(text('training.start'));
  await expect(game.playButton).toBeFocused();
  await game.press('result.toStart');
  await game.isReady();
});

test('shows the level that holds and lets the person redo the test, which never lowers it', async ({ page }) => {
  const game = new TrainingGame(page);
  await openAt(game, 'add_carry_2d', 3);
  const held = text('skill.add_carry_2d');
  await expect(game.heading).toHaveText(`${text('training.youAreAt', { level: 9 })} ${held}`);
  await expect(game.playButton).toHaveText(text('training.start'));
  await expect(game.home).not.toContainText(text('training.testFirst'));

  // A test that ends at the first level.
  await game.press('training.takeTest');
  await expect(page.locator('.placement-intro')).toContainText(text('placement.again'));
  await game.press('placement.start');
  for (let i = 0; i < 5; i++) await game.answer('wrong');
  const end = page.locator('.placement-end');
  await expect(async () => {
    await game.wait(100);
    await expect(end.getByRole('heading', { level: 1 })).toHaveText(`${text('placement.continuesAt')} ${held}`, { timeout: 100 });
  }).toPass();
  await expect(end).toContainText(text('placement.keepsLevel'));

  await game.press('placement.continue');
  await expect(game.heading).toHaveText(`${text('training.youAreAt', { level: 9 })} ${held}`);
  await expect(game.button('training.redoTest')).toBeVisible();
});

test('starts the next run where the last one stopped, with the keyboard only', async ({ page }) => {
  const game = new TrainingGame(page);
  await openAt(game, 'sub_1d', 15);
  await game.train();
  await game.giveUntilLevel(3, 'right');
  await game.leave();
  await expect(game.heading).toHaveText(`${text('training.stoppedAt', { level: 3 })} ${text('skill.mul_table_2_5')}`);
  const steps = game.end.locator('.stairs li .sr-only');
  await expect(steps).toHaveText([text('training.startsAt', { level: 2 }), text('training.steppedUp', { level: 3 })]);
  await game.train('training.again');
  await expect(game.run.locator('.run-level .sr-only')).toHaveText(text('training.level', { level: 3 }));
  await expect(game.run.locator('.run-points .sr-only')).toHaveText('0');
});

test('ends after ten minutes, without a clock, and lets the open question be finished', async ({ page }) => {
  const game = new TrainingGame(page);
  await openAt(game, 'add_1d', 3);
  await game.train();
  await game.give('right');
  await game.question();
  await expect(page.getByRole('timer')).toHaveCount(0);
  await game.wait(580_000);
  await game.give('right');
  await game.question();
  await game.wait(60_000);
  await expect(game.run).toBeVisible();
  await game.answer('right');
  await game.isEnded();
  await expect(game.end).toContainText(text('training.timeOver', { minutes: 10 }));
  await expect(game.end).toContainText(text('training.counts', { answers: 3, hits: 3 }));
  expect((await storedTraining(page)).map(({ result }) => result?.outcome)).toContain('time');
});

test('does not count a hidden tab in the ten minutes, but counts the reading after a mistake', async ({ page }) => {
  const game = new TrainingGame(page);
  await openAt(game, 'add_1d', 3);
  await game.train();
  await game.question();
  await setHidden(page, true);
  await game.wait(700_000);
  await setHidden(page, false);
  await game.give('right');
  await game.question();
  await expect(game.end).toBeHidden();

  await game.answer('wrong');
  await game.wait(610_000);
  await expect(game.run).toHaveAttribute('data-moment', 'miss');
  await game.goOn();
  // The question after the reading is the one that ends it.
  await game.answer('right');
  await game.isEnded();
  await expect(game.end).toContainText(text('training.timeOver', { minutes: 10 }));
});

test('stops the time under the menu and hides the question, and goes on with the same one', async ({ page }) => {
  const game = new TrainingGame(page);
  await openAt(game, 'add_1d', 3);
  await game.train();
  await game.give('right');
  await game.question();
  const question = game.run.locator('.run-question');
  const asked = await question.textContent();
  await page.keyboard.press('Escape');
  const menu = page.getByRole('dialog');
  await expect(menu.getByRole('heading')).toHaveText(text('pause.stopped'));
  await expect(question.locator('> *').first()).toBeHidden();
  await menu.getByRole('button', { name: text('menu.settings') }).click();
  await expect(page.locator('.run-options .clock-notice')).toHaveCount(0);
  // More than the whole Training takes
  await game.wait(700_000);
  await page.keyboard.press('Escape');
  await expect(menu.getByRole('button', { name: text('menu.settings') })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(menu).toHaveCount(0);
  await expect(question.locator('> *').first()).toBeVisible();
  expect(await question.textContent()).toBe(asked);
  await game.answer('right');
  await game.question();
  await expect.poll(async () => (await runNow(page))?.answers?.length).toBe(2);
  expect((await runNow(page))?.answers?.[1]?.attempt.latencyMs).toBeLessThan(5000);
});

test('is a whole run when the person leaves the question that was open after ten minutes', async ({ page }) => {
  const game = new TrainingGame(page);
  await openAt(game, 'add_1d', 3);
  await game.train();
  await game.give('right');
  await game.question();
  await game.wait(610_000);
  await game.leave();
  await expect(game.end).toContainText(text('training.timeOver', { minutes: 10 }));
  await expect(game.end).toContainText(text('training.counts', { answers: 1, hits: 1 }));
  await expect(game.end.getByRole('alert')).toHaveCount(0);
  await expect.poll(async () => (await runNow(page))?.result?.outcome).toBe('time');
});

test('starts from the progress that holds when Train is pressed, and not from the one on the screen', async ({ page }) => {
  const game = new TrainingGame(page);
  await openAt(game, 'sub_1d', 3);
  const tab = await game.openTab();
  await tab.importRun(runAt('add_carry_2d', 3), '2026-01-05T09:30:00Z');
  await expect(game.heading).toContainText(text('training.youAreAt', { level: 2 }));
  await game.train();
  await expect(game.run.locator('.run-level .sr-only')).toHaveText(text('training.level', { level: 9 }));
});

test('trains again from what is stored, and not from the run before', async ({ page }) => {
  const game = new TrainingGame(page);
  await openAt(game, 'sub_1d', 3);
  await game.train();
  await game.give('right');
  await game.leave();
  const tab = await game.openTab();
  await tab.importRun(runAt('add_carry_2d', 3), '2026-01-05T23:30:00Z');
  await game.train('training.again');
  await expect(game.run.locator('.run-level .sr-only')).toHaveText(text('training.level', { level: 9 }));
});

test('trains again only after the save, and not over a failure that nobody has seen', async ({ page }) => {
  const game = new TrainingGame(page);
  await fillStorage(page);
  await game.openWithHeldClock();
  await freeSpace(page);
  await game.importRun(runAt('sub_1d', 3));
  await game.goToTraining();
  await game.train();
  await game.question();
  const release = await holdStorage(page);
  await game.give('right');
  await game.question();
  await page.keyboard.press('Escape');
  await page.getByRole('dialog').getByRole('button', { name: text('training.leave') }).click();
  await expect(game.end).toBeVisible();
  await game.press('training.again');
  await page.evaluate(() => void (window as unknown as { fillSpace(): void }).fillSpace());
  await release();
  await expect(game.end.getByRole('alert')).toContainText(text('storage.full'));
  await expect(game.run).toBeHidden();
  // Now it has been seen.
  await game.train('training.again');
});

test('ignores the presses meant for the screen before', async ({ page }) => {
  const game = new TrainingGame(page);
  await game.openWithHeldClock();
  await game.importRun(runAt('sub_1d', 3));
  await game.goToTraining();
  // The second Enter of the one that opened this screen.
  await page.keyboard.press('Enter');
  await game.wait(100);
  await expect(game.home).toBeVisible();
  await game.train();
  await page.keyboard.press('Escape');
  await page.getByRole('dialog').getByRole('button', { name: text('training.leave') }).click();
  await expect(game.playButton).toBeFocused();
  await page.keyboard.press('Enter');
  await game.wait(100);
  await expect(game.end).toBeVisible();
  await game.train('training.again');
});

test('belongs to the day when it started, and counts the reviews from the day when it ended', async ({ page }) => {
  const game = new TrainingGame(page);
  await openAt(game, 'add_1d', 3);
  const day = () =>
    page.evaluate(() => {
      const now = new Date();
      return Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86_400_000;
    });
  // The screen before the run was opened on the day before.
  await page.clock.fastForward('24:00:00');
  const started = await day();
  await game.train();
  await game.question();
  await page.clock.fastForward('24:00:00');
  expect(await day()).toBe(started + 1);
  await game.give('wrong');
  await game.isEnded();
  await expect(game.end.locator('.reviews li')).toContainText(text('training.nextTraining'));
  await expect.poll(async () => (await runNow(page))?.day).toBe(started);
});

test('does not skip the mistake with an Enter that is held down', async ({ page }) => {
  const game = new TrainingGame(page);
  await openAt(game, 'add_1d', 3);
  await game.train();
  await game.type(999);
  await page.keyboard.down('Enter');
  await expect(game.run).toHaveAttribute('data-moment', 'miss');
  await expect(game.button('help.continue')).toBeFocused();
  await game.wait(1000);
  for (let i = 0; i < 3; i++) await page.keyboard.down('Enter');
  await game.wait(100);
  await expect(game.run).toHaveAttribute('data-moment', 'miss');
  await page.keyboard.up('Enter');
  await page.keyboard.press('Enter');
  await game.question();
});

test('leaves every key but Escape to the help, and starts the next question clean', async ({ page }) => {
  const game = new TrainingGame(page);
  await openAt(game, 'mul_near_base_2d', 3);
  await game.train();
  await game.answer('wrong');
  // A warm-up can have nothing to type.
  while ((await game.button('help.steps').count()) === 0) {
    await game.goOn();
    await game.answer('wrong');
  }
  await game.press('help.steps');
  await game.wait(1000);
  const steps = page.getByRole('group', { name: text('help.stepsTitle') });
  const typed = steps.locator('[data-state="now"] [role="img"]');
  await page.keyboard.type('12');
  await page.keyboard.press('Backspace');
  await expect(typed).toHaveAccessibleName(`${text('run.answer')} 1`);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.type('5');
  await page.keyboard.press('Enter');
  // The browser gives the focus back before it says that the dialog closed. The voice only comes back after.
  await expect(steps.locator('> [aria-live]').first()).not.toBeEmpty();
  await expect(steps).toBeFocused();
  await expect(typed).toHaveAccessibleName(`${text('run.answer')} 1`);
  await page.keyboard.press('Enter');
  await expect(steps.locator('[data-state="done"]')).toHaveCount(1);
  await expect(game.run).toHaveAttribute('data-moment', 'miss');

  await game.press('help.answer');
  await game.press('help.continue');
  await game.question();
  await expect(game.run.locator('.run-answer')).toHaveAccessibleName(text('run.answer'));
  await expect(steps).toBeHidden();
  await expect(game.run.locator('.run-points')).toContainText('0');
});

test('explains the question that was missed, and the answer that was typed', async ({ page }) => {
  const game = new TrainingGame(page);
  await openAt(game, 'add_carry_2d', 3);
  await game.train();
  for (let i = 0; i < 3; i++) {
    // Up to this level, there are no divisions.
    const [first, sign, second] = (await game.question()).split(' ');
    const [left, right] = [Number(first), Number(second)];
    const operator = sign === '+' ? 'add' : sign === '−' ? 'subtract' : 'multiply';
    const value = { add: left + right, subtract: left - right, multiply: left * right }[operator];
    const missed: Question = {
      skillTag: 'add_carry_2d',
      prompt: { kind: 'operation', operator, left, right },
      answerSpec: { kind: 'exact_number', value },
    };
    // One too many.
    await game.answer('wrong');
    const mistake = readMistake(missed, String(value + 1));
    if (mistake === null) throw new Error('One too many always says something');
    const explanation = explain(missed);
    const isFact = explanation.kind === 'fact';
    const line = textOf(isFact ? solvedPieces(english, explanation.fact) : rewrittenPieces(english, missed, explanation.rewritten));
    // With nothing to open, the idea takes the place of the line.
    const more = isFact && explanation.neighbors.length === 0 ? english.message(explanation.idea) : line;
    const tool = toolFor(missed, explanation);
    const named = tool === undefined ? '' : ` ${text('help.tool', { tool: { key: `tool.${tool}`, values: {} } })}`;
    await game.wait(1000);
    await expect(game.run.locator('.mistake-help > [aria-live]')).toHaveText(`${english.message(mistake)} ${more}${named}`);
    await game.goOn();
  }
});

test('leaves the reading after a mistake and the dialog over it out of the next answer', async ({ page }) => {
  const game = new TrainingGame(page);
  // In two steps, because React only draws between them: a question that should not come would come here.
  const pass = async (ms: number) => {
    await game.wait(3000);
    await expect(game.run).toBeVisible();
    await game.wait(ms);
  };
  await openAt(game, 'add_1d', 3);
  await game.train();
  await game.answer('wrong');
  await pass(30_000);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeVisible();
  await pass(20_000);
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(game.run.locator('.mistake-help > [aria-live]')).not.toBeEmpty();
  await expect(game.run).toHaveAttribute('data-moment', 'miss');
  await page.keyboard.press('Enter');
  await game.question();
  await game.wait(1000);
  await game.answer('right');

  // Over the feedback of a hit too, the next question waits for the dialog.
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeVisible();
  await pass(20_000);
  await page.keyboard.press('Enter');
  await game.question();
  await game.answer('right');
  const latencies = async () => (await runNow(page))?.answers?.map(({ attempt }) => attempt.latencyMs) ?? [];
  await expect.poll(async () => (await latencies()).length).toBe(3);
  for (const latency of (await latencies()).slice(1)) expect(latency).toBeLessThan(3000);
});

test('keeps each answer as it happens, without asking the browser over a question', async ({ page }) => {
  const game = new TrainingGame(page);
  await page.addInitScript(() => {
    const asked: string[] = [];
    Object.assign(window, { asked });
    navigator.storage.persist = () => {
      asked.push(document.querySelector('main')?.className ?? '');
      return Promise.resolve(false);
    };
  });
  const asked = () => page.evaluate(() => (window as unknown as { asked: string[] }).asked);
  await game.openWithHeldClock();
  await game.goToTraining();
  await game.train('training.withoutTest');
  await game.giveMany(2);
  await game.answer('right');
  await expect.poll(async () => (await runNow(page))?.answers?.length).toBe(3);
  expect(await asked()).toEqual([]);

  // The page closes in the middle.
  await game.reload();
  await game.goToTraining();
  await expect(game.heading).toContainText(text('training.youAreAt', { level: 1 }));
  await game.train();
  await game.give('right');
  await game.question();
  await game.leave();
  await expect(game.end).toContainText(text('storage.mayLose'));
  expect(await asked()).toEqual(['screen training-end']);
});

test('tells what comes back for review, with a question of the run', async ({ page }) => {
  const game = new TrainingGame(page);
  await openAt(game, 'add_1d', 3);
  await game.train();
  const missed = await game.question();
  await game.give('wrong');
  await game.leave();
  const review = game.end.locator('.reviews li');
  await expect(review).toContainText(text('skill.add_1d'));
  await expect(review).toContainText(text('training.tomorrow'));
  await expect(review.locator('.sr-only')).toHaveText(missed);
  await expect(review).toContainText(text('training.missed'));
  await expect(game.end).toContainText(text('training.noChange'));
  await expect(game.end).toContainText(text('training.leftEarly', { minutes: 10 }));
});

test('is clear about a run without answers, which changes nothing', async ({ page }) => {
  const game = new TrainingGame(page);
  await openAt(game, 'sub_1d', 3);
  await game.train();
  await game.leave();
  await expect(game.end).toContainText(text('training.noAnswers'));
  await expect(game.end).toContainText(text('training.noChange'));
  await expect(game.heading).toContainText(text('skill.sub_1d'));
  await expect(game.end.locator('.stairs')).toHaveCount(0);
  expect(await storedTraining(page)).toHaveLength(1);
});

for (const [choice, key, seconds] of [
  ['takes', 'training.offerTake', 22.5],
  ['refuses', 'training.offerStay', 25],
] as const) {
  test(`${choice} the shorter time once, and only the taken one is kept`, async ({ page }) => {
    const game = new TrainingGame(page);
    await openAt(game, last, 30);
    await game.train();
    await masterLastLevel(game);
    await game.leave();
    const offer = game.end.locator('.offer');
    await expect(offer).toContainText(text('training.offerTitle', { seconds: 22.5 }));
    await expect(offer).toContainText(text('training.offerPermanent'));
    await game.press(key, { seconds });
    const said = text(choice === 'takes' ? 'training.offerAccepted' : 'training.offerRefused', { seconds });
    await expect(offer).toHaveText(said);
    await expect(game.end.getByRole('status')).toHaveText(said);
    await expect(offer.getByRole('button')).toHaveCount(0);
    await expect(game.playButton).toBeFocused();
    const offers = async () => (await storedTraining(page)).filter(({ targetTime }) => targetTime !== undefined);
    await expect.poll(async () => (await offers()).length).toBe(choice === 'takes' ? 1 : 0);

    await game.press('result.toStart');
    await game.isReady();
    await game.wait(1000);
    await game.goToTraining();
    await expect(game.home).toContainText(text('training.toMasterLast', { hits: 18, window: 20, seconds }));
  });
}

test('offers nothing below the last level', async ({ page }) => {
  const game = new TrainingGame(page);
  await openAt(game, 'chain_3step', 15);
  await game.train();
  await game.giveUntilLevel(scenario.track.length, 'right');
  await game.leave();
  await expect(game.end.getByRole('heading', { name: text('training.up') })).toBeVisible();
  await expect(game.end.locator('.offer')).toHaveCount(0);
});

test('loses nothing with the storage full: it says so, tries again and trains again', async ({ page }) => {
  const game = new TrainingGame(page);
  await fillStorage(page);
  await game.openWithHeldClock();
  await game.goToTraining();
  await game.train('training.withoutTest');
  await game.giveUntilLevel(2, 'right');
  await game.leave();
  const problem = game.end.getByRole('alert');
  await expect(problem).toContainText(text('storage.full'));
  await expect(game.heading).toContainText(text('training.stoppedAt', { level: 2 }));
  // The progress of what is not saved holds while the page is open.
  await game.train('training.again');
  await expect(game.run.locator('.run-level .sr-only')).toHaveText(text('training.level', { level: 2 }));
  await game.giveMany(2);
  await game.leave();
  await expect(problem).toBeVisible();

  await freeSpace(page);
  await game.press('storage.retry');
  await expect(problem).toBeHidden();
  await expect(game.playButton).toBeFocused();
  await expect.poll(async () => (await storedTraining(page)).length).toBe(2);
  await game.reload();
  await game.goToTraining();
  await expect(game.heading).toContainText(text('training.youAreAt', { level: 2 }));
});

test('says when the level cannot be read, and reads it again', async ({ page }) => {
  const game = new TrainingGame(page);
  await game.openWithHeldClock();
  await page.evaluate(() => {
    const { transaction } = IDBDatabase.prototype;
    IDBDatabase.prototype.transaction = () => {
      throw new DOMException('', 'UnknownError');
    };
    Object.assign(window, { mend: () => (IDBDatabase.prototype.transaction = transaction) });
  });
  await game.openLine('play', 'training', 'train');
  await expect(game.home.getByRole('alert')).toContainText(text('training.readFailed'));
  await expect(game.playButton).toHaveCount(0);
  await page.evaluate(() => void (window as unknown as { mend(): void }).mend());
  await game.press('storage.retry');
  await expect(game.playButton).toBeFocused();
});

test('says that an entry is damaged, before a run and at its end', async ({ page }) => {
  const game = new TrainingGame(page);
  await game.openWithHeldClock();
  await game.importRun(runAt('sub_1d', 3));
  await page.evaluate(damageCopy);
  await game.goToTraining();
  const notice = text('training.damaged', { count: 1 });
  await expect(game.home).toContainText(notice);
  await expect(game.heading).toContainText(text('skill.sub_1d'));
  await game.train();
  await game.give('right');
  await game.leave();
  await expect(game.end).toContainText(notice);
});

test('says to a screen reader the level, each answer, the level that changed and the end', async ({ page }) => {
  const game = new TrainingGame(page);
  await openAt(game, 'sub_1d', 15);
  await expect(game.playButton).toHaveAccessibleDescription(/18 of the last 20/);
  await game.train();
  const status = game.run.getByRole('status');
  let moment = '';
  while (moment !== 'rung') moment = await game.answer('right');
  await expect(status).toContainText(text('training.level', { level: 3 }));
  await game.answer('wrong');
  await expect(status).toContainText(/\d/);
  await expect(game.button('help.continue')).toBeFocused();
  await game.goOn();
  await game.question();
  await game.leave();
  const said = game.end.getByRole('status');
  await expect(said).toContainText(`${text('training.stoppedAt', { level: 3 })}: ${text('skill.mul_table_2_5')}.`);
  await expect(said).toContainText(`${text('training.up')}: ${text('skill.sub_1d')}.`);
});

test.describe('in Portuguese', () => {
  test.use({ locale: 'pt-BR' });

  test('speaks it', async ({ page }) => {
    const game = new TrainingGame(page, portuguese);
    await openAt(game, 'sub_1d', 3);
    await expect(game.heading).toHaveText('Você está no nível 2 Subtração com resultado de um algarismo');
  });
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 375, height: 667 }, hasTouch: true, isMobile: true });

  test('goes from the start to the end by touch only', async ({ page }) => {
    const game = new TrainingGame(page, english, 'touch');
    await game.openWithHeldClock();
    await game.goToTraining();
    await game.train('training.withoutTest');
    await game.give('right');
    // The second tap of a double one on OK does not take the right answer away.
    await game.answer('wrong');
    await game.button('help.continue').tap();
    await expect(game.run).toHaveAttribute('data-moment', 'miss');
    await game.goOn();
    await game.question();
    await game.button('training.leave').tap();
    await page.getByRole('dialog').getByRole('button', { name: text('training.leave') }).tap();
    await game.isEnded();
    await expect(game.end).toContainText(text('training.counts', { answers: 2, hits: 1 }));
    await game.press('result.toStart');
    await game.isReady();
  });

  test('ends after ten minutes with the keypad on the screen', async ({ page }) => {
    const game = new TrainingGame(page, english, 'touch');
    await game.openWithHeldClock();
    await game.goToTraining();
    await game.train('training.withoutTest');
    await game.question();
    await game.wait(610_000);
    await game.answer('right');
    await game.isEnded();
    await expect(game.end).toContainText(text('training.timeOver', { minutes: 10 }));
  });

  test('does not type with the second tap of a double one on the button to go on', async ({ page }) => {
    const game = new TrainingGame(page, english, 'touch');
    await game.openWithHeldClock();
    await game.goToTraining();
    await game.train('training.withoutTest');
    await game.answer('wrong');
    await game.wait(1000);
    await game.button('help.continue').tap();
    await game.question();
    const seven = page.getByRole('button', { name: '7', exact: true });
    await seven.tap();
    await expect(game.run.locator('.run-answer')).toHaveText('');
    await game.wait(700);
    await seven.tap();
    await expect(game.run.locator('.run-answer')).toHaveText('7');
  });
});

for (const { width, height } of [
  { width: 375, height: 667 },
  // A phone on its side, and the lowest windows.
  { width: 568, height: 320 },
  { width: 820, height: 1180 },
  { width: 1024, height: 600 },
  { width: 1280, height: 650 },
  { width: 1366, height: 641 },
  { width: 1280, height: 800 },
]) {
  for (const texts of [english, portuguese]) {
    test.describe(`the menus at ${width}x${height} in ${texts.text('language.name')}`, () => {
      test.use({ viewport: { width, height }, locale: texts.locale });

      test('have every line whole on the screen', async ({ page }) => {
        const game = new TrainingGame(page, texts);
        await game.openWithHeldClock();
        await page.evaluate(() => document.fonts.ready);
        for (const way of [['again'], ['play', 'arcade'], ['play', 'arcade', 'climb', addSub.id], ['play', 'arcade', 'sprint', 'sprint-light'], ['play', 'training', 'train'], ['system', 'settings', 'image'], ['system', 'history', 'import']]) {
          await game.goTo(...way);
          for (const letters of ['of this device', 'narrow', 'wide'] as const) {
            if (letters !== 'of this device') await useLetters(page, letters);
            for (const line of await game.choices.all()) await expect(line, `${way.join(' ')}, ${letters}`).toBeInViewport({ ratio: 1 });
          }
        }
      });
    });
  }
}

test('shows on the start the record of a run that only now could be saved', async ({ page }) => {
  const game = new TrainingGame(page);
  await fillStorage(page);
  await game.openWithHeldClock();
  await game.climbRun();
  const { total } = await game.sum();
  await expect(game.result.getByRole('alert')).toContainText(text('storage.full'));
  await freeSpace(page);
  await game.press('result.toStart');
  await game.isReady();
  expect(await game.recordTotal()).toBe(total);
});

test('shows the level on the start, and remembers the Training as the last choice', async ({ page }) => {
  const game = new TrainingGame(page);
  await game.openWithHeldClock();
  const about = text('menu.train.about');
  await game.goTo('play', 'training', 'train');
  await expect(game.entry).toHaveAccessibleDescription(`${about} ${text('start.noLevel')}`);
  await game.goToTraining();
  await game.train('training.withoutTest');
  await game.giveUntilLevel(2, 'right');
  await game.leave();
  await game.press('result.toStart');
  await game.isReady();
  await game.isMarked('train');
  await expect(game.entry).toHaveAccessibleDescription(`${about} ${text('start.level')} 2`);
  await game.reload();
  await expect(game.line('again')).toHaveAccessibleDescription(`${pickText(scenario.name, 'en')}. ${pickText(scenario.description, 'en')} ${text('start.level')} 2`);
  // A Climb after it is a Climb, also when played again.
  await game.goTo('play', 'arcade', 'climb', addSub.id);
  await game.climbRun();
  await game.play();
  await expect(game.run.locator('.run-level')).toHaveCount(0);
});

/** Right answers until the last level is mastered again in this run. */
async function masterLastLevel(game: TrainingGame): Promise<void> {
  expect(numberOf(last)).toBe(scenario.track.length);
  await game.giveMany(40);
}

/** The run that is being played, as it is stored. */
async function runNow(page: Page) {
  return (await storedTraining(page)).toSorted((a, b) => (a.endedAt ?? 0) - (b.endedAt ?? 0)).at(-1);
}

async function setHidden(page: Page, isHidden: boolean): Promise<void> {
  await page.evaluate((hidden) => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden });
    document.dispatchEvent(new Event('visibilitychange'));
  }, isHidden);
}

/** Runs in the page. Stores the first entry once more, without its answers. */
function damageCopy(): Promise<void> {
  return new Promise((resolve, reject) => {
    const opening = indexedDB.open('carry-one');
    opening.onerror = () => reject(new Error('The database did not open'));
    opening.onsuccess = () => {
      const store = opening.result.transaction('training', 'readwrite').objectStore('training');
      const reading = store.getAll();
      reading.onsuccess = () => {
        const [entry] = reading.result as Record<string, unknown>[];
        const writing = store.put({ ...entry, answers: null }, 'training:damaged');
        writing.onsuccess = () => {
          opening.result.close();
          resolve();
        };
      };
    };
  });
}
