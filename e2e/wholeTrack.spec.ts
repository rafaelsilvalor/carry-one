import type { Locator } from '@playwright/test';
import allAreas from '../scenarios/climb-all-areas.json' with { type: 'json' };
import { expect, test } from './fixtures';
import { english } from './texts';
import { scenario, storedTraining, TrainingGame } from './trainingGame';

const { text, number } = english;
const aDay = 86_400_000;

/** The placement test inside the game, from the first screen of the Training. */
async function takeTest(game: TrainingGame, hits: readonly boolean[]): Promise<Locator> {
  await game.press('training.takeTest');
  await game.press('placement.start');
  await game.question();
  // For a moment, the keys ignore a tap: it could be the second one on the button to start.
  await game.wait(1000);
  for (const isHit of hits) await game.answer(isHit ? 'right' : 'wrong');
  const end = game.page.locator('.placement-end');
  await expect(async () => {
    await game.wait(100);
    expect(await end.count()).toBe(1);
  }).toPass({ intervals: [0], timeout: 10_000 });
  return end;
}

const passed = [true, true, true, true, true];

for (const input of ['keyboard', 'touch'] as const) {
  test.describe(`with the ${input}`, () => {
    if (input === 'touch') test.use({ viewport: { width: 375, height: 667 }, hasTouch: true, isMobile: true });

    test('goes from the first visit to the next day: the test, a Training and a new Climb', async ({ page }) => {
      const game = new TrainingGame(page, english, input);
      await game.openWithHeldClock();

      // The test stops in the third level.
      await game.goToTraining();
      const end = await takeTest(game, [...passed, ...passed, true, true, false, false, false]);
      await expect(end.getByRole('heading', { level: 1 })).toHaveText(`${text('placement.startsAt')} ${text('skill.mul_table_2_5')}`);
      await game.press('placement.continue');
      await expect(game.heading).toHaveText(`${text('training.youAreAt', { level: 3 })} ${text('skill.mul_table_2_5')}`);

      // The Training goes up a level, explains a mistake and ends by the time.
      await game.train();
      await game.giveUntilLevel(4, 'right');
      const missed = await game.question();
      await game.answer('wrong');
      await expect(page.locator('.mistake-help')).toBeVisible();
      await game.goOn();
      await game.question();
      await page.clock.fastForward(10 * 60_000);
      await game.answer('right');
      await game.isEnded();
      await expect(game.end).toContainText(text('training.timeOver', { minutes: 10 }));
      await expect(game.heading).toHaveText(`${text('training.stoppedAt', { level: 4 })} ${text('skill.add_2d_1d')}`);
      const review = game.end.getByRole('listitem').filter({ hasText: text('training.tomorrow') });
      await expect(review).toHaveCount(1);
      await expect(review).toContainText(missed);
      const kept = await storedTraining(page);
      expect(kept.map(({ kind }) => kind).toSorted()).toEqual(['placement', 'training']);

      // A Climb of every area, with a record of its own.
      await game.press('result.toStart');
      await game.isReady();
      // The start ignores a press that comes too early.
      await game.wait(1000);
      if (input === 'touch') await game.climb(allAreas).tap();
      else await game.climb(allAreas).check();
      await expect(game.climb(allAreas)).toBeChecked();
      await game.playButton.focus();
      await game.climbRun();
      const { total } = await game.sum();
      expect(total).toBeGreaterThan(0);

      // The next day, in a page that was loaded again.
      await page.clock.pauseAt((await page.evaluate(() => Date.now())) + aDay);
      await game.reload();
      await expect(game.climb(allAreas)).toBeChecked();
      expect(await game.recordTotal()).toBe(total);
      await expect(game.record).toContainText(number(total));
      expect(await storedTraining(page)).toEqual(kept);
      await game.goToTraining();
      await expect(game.heading).toHaveText(`${text('training.youAreAt', { level: 4 })} ${text('skill.add_2d_1d')}`);
      await game.train();
      await game.give('right');
    });
  });
}

test('passes every level of the test, and trains in the last one after a reload', async ({ page }) => {
  const game = new TrainingGame(page);
  await game.openWithHeldClock();
  await game.goToTraining();
  const end = await takeTest(game, scenario.track.flatMap(() => passed));
  const last = scenario.track.at(-1)?.skill ?? 'add_1d';
  await expect(end).toContainText(text('placement.top'));
  await expect(end.locator('dt')).toHaveCount(scenario.track.length);
  await game.press('placement.continue');
  await game.reload();
  await game.goToTraining();
  await expect(game.heading).toHaveText(`${text('training.youAreAt', { level: scenario.track.length })} ${text(`skill.${last}`)}`);
  await game.train();
  await game.give('right');
});
