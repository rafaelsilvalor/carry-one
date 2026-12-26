import { expect, test } from './fixtures';
import { Game } from './game';
import { portuguese } from './texts';

test('keeps the language, the record and the sound choice after a reload', async ({ page }) => {
  const game = new Game(page);
  await game.openWithHeldClock();
  await expect(game.button('sound.label')).toHaveAttribute('aria-pressed', 'true');
  await page.getByLabel(game.texts.text('language.label')).selectOption('pt-BR');
  const inPortuguese = game.in(portuguese);
  await inPortuguese.button('sound.label').click();
  await expect(game.record).toHaveText(portuguese.text('start.noRecord'));

  await inPortuguese.playButton.focus();
  await inPortuguese.play();
  await inPortuguese.playUntilThirdMistake(2);
  const { total } = await inPortuguese.sum();

  await inPortuguese.reload();
  await expect(game.playButton).toHaveText(portuguese.text('start.play'));
  await expect(page.getByLabel(portuguese.text('language.label'))).toHaveValue('pt-BR');
  await expect(inPortuguese.button('sound.label')).toHaveAttribute('aria-pressed', 'false');
  expect(await game.recordTotal()).toBe(total);
});

test('keeps a run whose page closes under the last feedback', async ({ page }) => {
  const game = new Game(page);
  await game.openWithHeldClock();
  await game.play();
  await game.answer('right');
  const points = await game.points();
  for (let i = 0; i < 3; i++) await game.answer('wrong');
  // The clock is held, so the result never comes.
  await expect(game.run).toHaveAttribute('data-moment', 'miss');
  await expect.poll(() => page.evaluate(countRuns)).toBe(1);

  await game.reload();
  expect(await game.recordTotal()).toBe(points);
});

test('celebrates a new record and compares every run with the one before it', async ({ page }) => {
  const game = new Game(page);
  const { text } = game.texts;
  await game.openWithHeldClock();
  await expect(game.record).toHaveText(text('start.noRecord'));

  await game.play();
  await game.playUntilThirdMistake(2);
  const first = await game.sum();
  await expect(game.standing).toHaveText(text('result.firstRecord'));

  await game.play();
  await game.playUntilThirdMistake(1);
  const lower = await game.sum();
  await expect(game.standing).toHaveText(
    text('result.belowRecord', { record: first.total, missing: first.total - lower.total }),
  );

  await game.play();
  await game.playUntilThirdMistake(4);
  const higher = await game.sum();
  expect(higher.total).toBeGreaterThan(first.total);
  await expect(game.standing).toContainText(text('result.newRecord'));
  await expect(game.standing).toContainText(text('result.previousRecord', { record: first.total }));

  await game.goToStart();
  expect(await game.recordTotal()).toBe(higher.total);
});

test('makes no record of a run left in the middle', async ({ page }) => {
  const game = new Game(page);
  const { text } = game.texts;
  await game.openWithHeldClock();
  await game.play();
  await game.playUntilThirdMistake(1);
  const { total } = await game.sum();

  await game.play();
  for (let i = 0; i < 4; i++) await game.answer('right');
  await game.question();
  await game.leave();
  expect((await game.sum()).total).toBeGreaterThan(total);
  await expect(game.result.getByRole('heading')).toHaveText(text('result.left'));
  await expect(game.standing).toHaveText(text('result.leftRecord'));

  await game.goToStart();
  expect(await game.recordTotal()).toBe(total);
  await game.reload();
  expect(await game.recordTotal()).toBe(total);
});

test('takes the record to another device in a file, and refuses a broken one in words', async ({ page, otherDevice }) => {
  const game = new Game(page);
  await game.openWithHeldClock();
  await game.play();
  await game.playUntilThirdMistake(2);
  const { total } = await game.sum();
  await game.goToStart();
  const download = page.waitForEvent('download');
  await game.export();
  expect((await download).suggestedFilename()).toMatch(/\.carryone\.json$/);
  const file = await (await download).path();
  await expect(game.report).toHaveText(game.texts.text('history.exported'));

  const other = new Game(otherDevice);
  const { text } = other.texts;
  await other.open();
  await other.import({ name: 'broken.json', mimeType: 'application/json', buffer: Buffer.from('{"schema": 1, "runs": [') });
  await expect(other.report).toHaveText(`${text('history.importFailed')} ${text('history.notJson')}`);
  await expect(other.record).toHaveText(text('start.noRecord'));

  await other.import(file);
  // Chromium without a window never promises to keep the data.
  await expect(other.report).toHaveText(`${text('history.added', { count: 1 })} ${text('storage.mayLose')}`);
  await expect(other.record).toContainText(text('start.record'));
  expect(await other.recordTotal()).toBe(total);
});

/** Runs in the page, and reads what is really stored. */
function countRuns(): Promise<number> {
  return new Promise((resolve, reject) => {
    const opening = indexedDB.open('carry-one');
    opening.onerror = () => reject(new Error('The storage does not open'));
    opening.onsuccess = () => {
      const counting = opening.result.transaction('runs').objectStore('runs').count();
      counting.onsuccess = () => {
        opening.result.close();
        resolve(counting.result);
      };
    };
  });
}
