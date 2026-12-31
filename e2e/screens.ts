import { expect } from './fixtures';
import type { Game } from './game';
import { scenario } from './trainingGame';

/** One line of each level of the menu that no other step opens. */
const menuLevels = [
  ['play', 'play'],
  ['arcade', 'play', 'arcade'],
  ['training', 'play', 'training', 'test'],
  ['progress', 'evolution', 'records'],
  ['system', 'system', 'credits'],
  ['settings', 'system', 'settings', 'audio'],
  ['picture', 'system', 'settings', 'image', 'theme'],
  ['sound', 'system', 'settings', 'audio', 'sound'],
  ['language', 'system', 'settings', 'language', 'locale'],
] as const;

/** Goes through every screen and calls `inspect` with each one standing still. Needs the clock held. */
export async function visitScreens(game: Game, inspect: (screen: string) => Promise<void>): Promise<void> {
  const { page } = game;
  const hits = async (count: number) => {
    for (let i = 0; i < count; i++) await game.answer('right');
  };
  const leave = async () => {
    await game.question();
    await game.leave();
  };

  await inspect('start without a record');
  await game.chooseNextClimb();
  await inspect('start with another climb chosen');
  for (const [name, ...way] of menuLevels) {
    await game.goTo(...way);
    await inspect(`menu: ${name}`);
  }
  await game.goTo('again');
  await game.play();
  await inspect('question');
  expect(await game.answer('right')).toBe('hit');
  await inspect('hit');
  await hits(3);
  expect(await game.answer('right')).toBe('rung');
  await inspect('new rung');
  await hits(4);
  expect(await game.answer('right')).toBe('rung');
  await inspect('new rung and ten in a row');

  // The last rungs have the longest questions and answers.
  await hits(22);
  await game.question();
  await game.type(8888);
  await inspect('long question with a full answer');
  for (let i = 0; i < 4; i++) await page.keyboard.press('Backspace');
  expect(await game.answer('wrong')).toBe('miss');
  await inspect('miss');
  await game.question();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeVisible();
  await inspect('leave dialog');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog')).toBeHidden();
  await game.playUntilThirdMistake(0, 2);
  await inspect('result with the first record');

  await game.play();
  await game.answer('right');
  await game.answer('wrong');
  await hits(9);
  expect(await game.answer('right')).toBe('streak');
  await inspect('ten in a row');
  await hits(29);
  await game.isEnded();
  await expect(game.standing).toContainText(game.texts.text('result.newRecord'));
  await inspect('result with a new record');

  await game.play();
  await game.answer('right');
  await leave();
  await expect(game.standing).toHaveText(game.texts.text('result.leftRecord'));
  await inspect('result of a run left in the middle');
  await game.play();
  await leave();
  await expect(game.result).toContainText(game.texts.text('result.noAnswers'));
  await inspect('result without answers');

  await game.goToStart();
  await inspect('start with a record');
  await game.import({ name: 'other.json', mimeType: 'application/json', buffer: Buffer.from('{"schema": 99}') });
  await expect(game.report).toContainText(game.texts.text('history.otherSchema'));
  await inspect('refused import');
  await game.import({ name: 'empty.json', mimeType: 'application/json', buffer: Buffer.from('{"schema": 1, "runs": []}') });
  await expect(game.report).toHaveText(game.texts.text('history.emptyFile'));
  await inspect('accepted import');

  await game.goTo('play', 'arcade', 'sprint', 'sprint-hard');
  await inspect('start with a Sprint chosen');
  await game.play();
  await inspect('question of a Sprint');
  await game.answer('right');
  await inspect('hit in a Sprint');
  await game.answer('wrong');
  await inspect('miss in a Sprint');
  await game.skip(125_000);
  await game.isEnded();
  await inspect('result of a Sprint');

  await game.goToStart();
  await game.openEvolution();
  await inspect('progress');
  await game.button('evolution.view.table').click();
  await inspect('progress in a table');
  await game.button('evolution.records').click();
  await inspect('records');
}

/** Every view of the Progress, one after the other. Needs a history like `threeMonths`. */
export async function visitEvolution(game: Game, inspect: (name: string) => Promise<void>): Promise<void> {
  const { page, texts } = game;
  await inspect('levels');
  await page.getByRole('radio', { name: /^4\. / }).check();
  await inspect('level with a chart');
  await page.locator('.evolution-week').last().hover();
  await expect(page.locator('.evolution-tip').last()).toBeVisible();
  await game.button('evolution.view.accuracy').click();
  await inspect('accuracy');
  await game.button('evolution.view.table').click();
  await inspect('table');
  await page.getByRole('radio', { name: new RegExp(`^${scenario.track.length}\\. `) }).check();
  await inspect('level without answers');
  await page.getByRole('button', { name: texts.text('evolution.records'), exact: true }).click();
  await inspect('records');
  await page.locator('.evolution-run').last().click();
  await inspect('records without a run');
}
