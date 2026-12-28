import type { SkillTag } from '../src/core/engine/question';
import { expect, test } from './fixtures';
import { brokenTexts, freeAxeFromHeldClock, seriousProblems } from './inspect';
import { english, longTexts, portuguese } from './texts';
import { runAt, scenario, TrainingGame } from './trainingGame';

// Without motion, axe never measures a color halfway through an animation.
test.use({ contextOptions: { reducedMotion: 'reduce' } });

const last = scenario.track.at(-1)?.skill ?? 'add_1d';

for (const viewport of [
  { width: 320, height: 568 },
  { width: 375, height: 667 },
  { width: 568, height: 320 },
  { width: 820, height: 1180 },
  { width: 1280, height: 800 },
]) {
  test.describe(`at ${viewport.width}x${viewport.height}`, () => {
    test.use({ viewport });

    test('never covers the question, the answer and what was typed with the help', async ({ page }) => {
      const game = new TrainingGame(page);
      await start(game, 'add_1d', 3);
      await game.train();
      await game.answer('wrong');
      await page.evaluate(() => {
        const help = document.querySelector('.run-help');
        if (help === null) throw new Error('There is no help');
        const mock = document.createElement('div');
        mock.innerHTML = `
          <p style="font-size: 18px; padding: 8px">Take from one number and give to the other</p>
          <p style="font-size: 28px; padding: 8px">8 + 7 = 10 + 5</p>
          <button style="height: 52px; width: 50%">Another way</button><button style="height: 52px; width: 50%">Continue</button>`;
        help.firstElementChild?.setAttribute('style', 'display: none');
        help.append(mock);
      });
      const box = (selector: string) => game.run.locator(selector).evaluate((element) => element.getBoundingClientRect().toJSON() as DOMRect);
      const [corner, question, answer, note, help] = await Promise.all(
        ['.run-corner', '.run-question', '.run-answer', '.run-note', '.run-help'].map(box),
      );
      if (!corner || !question || !answer || !note || !help) throw new Error('Something is missing');
      expect(question.top).toBeGreaterThanOrEqual(corner.bottom - 1);
      expect(answer.top).toBeGreaterThanOrEqual(question.bottom - 1);
      expect(note.top).toBeGreaterThanOrEqual(answer.bottom - 1);
      expect(help.top).toBeGreaterThanOrEqual(note.bottom - 1);
      expect(help.bottom).toBeLessThanOrEqual(viewport.height + 0.5);
      expect(await game.run.locator('.run-help').evaluate((element) => element.scrollHeight - element.clientHeight)).toBe(0);
      expect(await brokenTexts(page)).toEqual([]);
    });

    for (const { name, texts, letters } of [
      { name: 'in English, with no serious accessibility problem', texts: english, letters: '100%' },
      { name: 'in Portuguese', texts: portuguese, letters: '100%' },
      { name: 'with texts 40% longer', texts: longTexts, letters: '100%' },
      { name: 'in Portuguese with letters twice as large', texts: portuguese, letters: '200%' },
    ]) {
      test.describe(name, () => {
        test.use({ locale: texts === portuguese ? 'pt-BR' : 'en-US' });

        test('shows every screen of the Training whole', async ({ page }) => {
          const game = new TrainingGame(page, texts);
          await game.openWithHeldClock(texts === longTexts ? '?pseudo' : '');
          await page.addStyleTag({ content: `:root { font-size: ${letters}; }` });
          await freeAxeFromHeldClock(page);
          await visit(game, async (screen) => {
            if (texts === english) expect.soft((await seriousProblems(page)).problems, screen).toEqual([]);
            // With letters this large the dialog scrolls.
            if (letters === '200%' && screen === 'leave dialog') return;
            expect.soft(await brokenTexts(page), screen).toEqual([]);
          });
        });
      });
    }
  });
}

test.describe('with forced colors', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce', forcedColors: 'active' } });

  test('still tells the steps apart and shows where the focus is', async ({ page }) => {
    const game = new TrainingGame(page);
    await start(game, 'sub_1d', 15);
    await game.train();
    await game.answer('wrong');
    const goOn = game.button('placement.continue');
    expect(await goOn.evaluate((button) => getComputedStyle(button).outlineStyle)).not.toBe('none');
    await game.goOn();
    await game.giveUntilLevel(3, 'right');
    await game.leave();
    const steps = game.end.locator('.stairs li');
    await expect(steps).toHaveCount(2);
    for (const step of await steps.all()) {
      const { width, color, background } = await step.evaluate((element) => {
        const { borderTopWidth, borderTopColor, backgroundColor } = getComputedStyle(element);
        return { width: borderTopWidth, color: borderTopColor, background: backgroundColor };
      });
      expect(parseFloat(width)).toBeGreaterThan(2);
      expect(color).not.toBe(background);
    }
  });
});

async function start(game: TrainingGame, ...run: Parameters<typeof runAt>): Promise<void> {
  await game.openWithHeldClock();
  await game.importRun(runAt(...run));
  await game.goToTraining();
}

async function visit(game: TrainingGame, inspect: (screen: string) => Promise<void>): Promise<void> {
  const { page } = game;
  await inspect('start of the game');
  await game.goToTraining();
  await inspect('before the first run');
  await game.press('result.toStart');
  await game.isReady();
  await game.wait(1000);

  const [longest = 'add_1d'] = scenario.track
    .slice(1)
    .map(({ skill }): SkillTag => skill)
    .toSorted((a, b) => game.texts.text(`skill.${b}`).length - game.texts.text(`skill.${a}`).length);
  await game.importRun(runAt(longest, 15));
  await game.goToTraining();
  await inspect('before a run');
  await game.train();
  await inspect('question');
  await game.answer('wrong');
  await inspect('miss');
  await game.goOn();
  await game.question();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeVisible();
  await inspect('leave dialog');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog')).toBeHidden();
  let moment = '';
  for (let i = 0; i < 60 && moment !== 'rung'; i++) moment = await game.answer('right');
  expect(moment).toBe('rung');
  await inspect('new level');
  await game.leave();
  await inspect('end with a new level');
  await game.train('training.again');
  await game.leave();
  await inspect('end without answers');
  await game.press('result.toStart');
  await game.isReady();
  await game.wait(1000);

  await game.importRun(runAt(last, 30), '2026-01-05T09:30:00Z');
  await game.goToTraining();
  await game.train();
  await game.giveMany(40);
  await game.leave();
  await expect(game.end.locator('.offer')).toBeVisible();
  await inspect('end with the offer');
}
