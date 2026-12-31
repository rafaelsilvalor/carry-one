import addSub from '../scenarios/climb-add-sub.json' with { type: 'json' };
import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import type { Game } from './game';
import { light, SprintGame } from './sprintGame';
import { english } from './texts';
import { scenario, TrainingGame } from './trainingGame';

const { text, number } = english;

test.use({ contextOptions: { reducedMotion: 'reduce' } });

interface Played {
  climb: number;
  sprint: number;
  /** Of the first level, in the three runs together. */
  sums: { hits: number; answers: number };
}

/** A Climb, a Sprint and a Training until its second level, with the numbers that each one showed. */
async function playEveryRun(page: Page): Promise<Played> {
  const sums = { hits: 0, answers: 0 };
  const answer = async (game: Game, kind: 'right' | 'wrong') => {
    // No other level asks this.
    if (/^\d \+ \d$/.test(await game.question())) {
      sums.answers++;
      if (kind === 'right') sums.hits++;
    }
    return game.answer(kind);
  };

  const game = new SprintGame(page);
  await game.openWithHeldClock();
  await game.play();
  for (const kind of ['right', 'right', 'right', 'right', 'wrong', 'wrong', 'wrong'] as const) await answer(game, kind);
  await game.isEnded();
  const climb = (await game.sum()).total;

  await game.goToStart();
  await game.choose(light);
  await game.play();
  for (const kind of ['right', 'wrong', 'right'] as const) await answer(game, kind);
  await game.question();
  await game.skip(121_000);
  await game.isEnded();
  const sprint = (await game.sum()).total;

  await game.goToStart();
  const training = new TrainingGame(page).assumeHeldClock();
  await training.goToTraining();
  await training.train('training.withoutTest');
  const level = page.locator('.run-level .sr-only');
  await answer(training, 'wrong');
  await training.goOn();
  await training.question();
  for (let i = 0; i < 40 && (await level.textContent()) !== text('training.level', { level: 2 }); i++) {
    await answer(training, 'right');
    await training.question();
  }
  await expect(level).toHaveText(text('training.level', { level: 2 }));
  await training.leave();
  await training.press('result.toStart');
  await training.isReady();
  await training.wait(1000);
  return { climb, sprint, sums };
}

/** What each view of the Progress says, as it is read. */
async function readEvolution(page: Page): Promise<Record<'first' | 'current' | 'records' | 'climb' | 'sprint', string[]>> {
  const lines = async (place: string) => (await page.locator(place).allInnerTexts()).flatMap((all) => all.split('\n')).map((line) => line.trim()).filter(Boolean);
  const current = [...(await lines('.evolution-mastered')), ...(await lines('.evolution-band'))];
  await page.getByRole('radio', { name: /^1\. / }).check();
  await page.locator('.evolution-views').getByRole('button', { name: text('evolution.view.table'), exact: true }).click();
  const first = [...(await lines('.evolution-band')), ...(await lines('.evolution-table tbody :is(th, td)'))];
  await page.getByRole('button', { name: text('evolution.records'), exact: true }).click();
  const records = await lines('.evolution-run span');
  const lastOf = async (name: string) => {
    await page.locator('.evolution-run', { hasText: name }).click();
    return lines('.evolution-last li');
  };
  return { first, current, records, climb: await lastOf(addSub.name.en), sprint: await lastOf(`Sprint: ${light.name.en}`) };
}

test.describe('in Blue', () => {
  test.use({ chosenTheme: 'blue' });

  test('shows in the Progress the numbers of a Climb, a Sprint and a Training', async ({ page }) => {
    const { climb, sprint, sums } = await playEveryRun(page);
    const game = new TrainingGame(page).assumeHeldClock();
    await game.openEvolution();
    const shown = await readEvolution(page);
    expect(shown.current.join(' ')).toContain(text('evolution.masteredOf', { levels: scenario.track.length }));
    expect(shown.current[0]).toMatch(/^1\b/);
    expect(shown.current.join(' ')).toContain(text('evolution.here'));
    expect(shown.first.join(' ')).toContain(text('evolution.mastered'));
    const percent = text('result.percent', { percent: Math.floor((100 * sums.hits) / sums.answers) });
    expect(shown.first).toEqual(expect.arrayContaining([text('evolution.thisWeek'), percent, number(sums.answers)]));
    // The time of the three runs together, which is short because nobody waits here.
    expect(shown.first).toEqual(expect.arrayContaining([expect.stringMatching(/^0\.\d s$/)]));
    expect(shown.climb).toEqual([`${number(climb)} ${text('evolution.isRecord')}`]);
    expect(shown.sprint).toEqual([`${number(sprint)} ${text('evolution.isRecord')}`]);
    expect(shown.records).toEqual(expect.arrayContaining([number(climb), number(sprint)]));
  });
});

test('takes the three runs to another device in one file, with the same Progress there', async ({ page, otherDevice }) => {
  const { climb, sprint } = await playEveryRun(page);
  const game = new SprintGame(page).assumeHeldClock();
  const download = page.waitForEvent('download');
  await game.export();
  const file = await (await download).path();

  const other = new SprintGame(otherDevice);
  await other.openWithHeldClock();
  await other.import(file);
  await expect(other.report).toContainText(text('history.added', { count: 3 }));
  await other.goTo('play', 'arcade', 'climb', addSub.id);
  await expect(other.climb(addSub)).toHaveAccessibleDescription(`${addSub.description.en} ${text('start.record')} ${number(climb)}`);
  await other.choose(light);
  await expect(other.difficulty(light)).toHaveAccessibleDescription(`${light.description.en} ${text('start.record')} ${number(sprint)}`);

  await game.openEvolution();
  await other.openEvolution();
  expect(await readEvolution(otherDevice)).toEqual(await readEvolution(page));

  // The Training goes on from where it was.
  const training = new TrainingGame(otherDevice).assumeHeldClock();
  await training.reload();
  await training.goToTraining();
  await expect(training.heading).toContainText(text('training.youAreAt', { level: 2 }));
});
