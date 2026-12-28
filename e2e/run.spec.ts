import scenario from '../scenarios/climb-add-sub.json' with { type: 'json' };
import { expect, test } from './fixtures';
import { Game } from './game';

test('climbs to the top with the keyboard only', async ({ page }) => {
  const game = new Game(page);
  await game.openWithHeldClock();
  await game.play();

  const answers = scenario.rungs.length * scenario.levelUp.hits;
  let gained = 0;
  for (let i = 0; i < answers; i++) {
    expect(await game.answer('right')).not.toBe('miss');
    gained += await game.gain();
  }
  await game.isEnded();

  await expect(game.result.getByRole('heading')).toHaveText(game.texts.text('result.top'));
  const { points, bonus, total } = await game.sum();
  expect(points).toBe(gained);
  expect(bonus).toBeGreaterThan(0);
  expect(total).toBe(points + bonus);
  await expect(game.result).toContainText('100%');
});

test('ends on the third mistake with the keyboard only, in real time', async ({ page }) => {
  const game = new Game(page);
  await game.open();
  await game.play();

  for (let i = 0; i < 4; i++) expect(await game.answer('right')).toBe('hit');
  expect(await game.answer('wrong')).toBe('miss');
  expect(await game.answer('right')).toBe('rung');
  const gained = await game.points();
  expect(await game.answer('wrong')).toBe('miss');
  expect(await game.answer('wrong')).toBe('miss');
  await game.isEnded();

  await expect(game.result.getByRole('heading')).toHaveText(game.texts.text('result.mistakes'));
  const { points, bonus, total } = await game.sum();
  expect(points).toBe(gained);
  expect(total).toBe(points + bonus);
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true });

  test('plays a run by touch on the keypad', async ({ page }) => {
    const game = new Game(page, undefined, 'touch');
    await game.open();
    await game.play();

    for (const key of await game.run.locator('.run-keys button').all()) await expect(key).toBeInViewport({ ratio: 1 });
    await game.type(12);
    await game.button('run.erase').tap();
    await expect(game.run.locator('.run-answer')).toHaveText('1');
    await game.button('run.erase').tap();

    expect(await game.answer('right')).toBe('hit');
    const gained = await game.points();
    for (let i = 0; i < 3; i++) expect(await game.answer('wrong')).toBe('miss');
    await game.isEnded();

    const { points, bonus, total } = await game.sum();
    expect(points).toBe(gained);
    expect(total).toBe(points + bonus);
  });
});

test('plays again with Enter, but not with the Enter meant for the last feedback', async ({ page }) => {
  const game = new Game(page);
  await game.openWithHeldClock();
  await game.play();
  await game.playUntilThirdMistake(0);

  await page.keyboard.press('Enter');
  await expect(game.result).toBeVisible();
  await expect(game.playButton).toBeFocused();

  await game.wait(1000);
  await page.keyboard.press('Enter');
  await expect(game.run).toBeVisible();
  await game.question();
});

test('says to a screen reader how each answer went, and nothing under the open dialog', async ({ page }) => {
  const game = new Game(page);
  const status = game.run.getByRole('status');
  await game.openWithHeldClock();
  await game.play();
  await game.answer('right');
  await expect(status).toHaveText(/^Right\. \+\d+$/);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(status).toBeEmpty();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog')).toBeHidden();

  const question = await game.question();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(status).toBeEmpty();
  await page.keyboard.press('Enter');
  await expect(status).toHaveText(question);
  await game.answer('wrong');
  await expect(status).toHaveText(/^Wrong\. The answer is \d+$/);
  for (let i = 0; i < 3; i++) await game.answer('right');
  expect(await game.answer('right')).toBe('rung');
  await expect(status).toHaveText(/^Right\. \+\d+\. Rung 2$/);
});

test('gives the points of the time between the question and Enter, and of nothing else', async ({ page }) => {
  const { points = 0, refMs = 0 } = scenario.rungs[0] ?? {};
  const { min, max, fullAt } = scenario.scoring.speed;
  const game = new Game(page);
  await game.openWithHeldClock();
  await game.play();

  await game.wait(refMs + 100);
  await game.answer('right');
  expect(await game.gain()).toBe(points * min);

  // The time of that question and of its feedback must not count in this one.
  await game.question();
  await game.wait(refMs * fullAt - 200);
  await game.answer('right');
  expect(await game.gain()).toBe(points * max);

  // Reading the dialog does not stop the clock.
  await game.question();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeVisible();
  await game.wait(refMs + 100);
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog')).toBeHidden();
  await game.answer('right');
  expect(await game.gain()).toBe(points * min);
});

test('goes on to the next question under the open dialog', async ({ page }) => {
  const game = new Game(page);
  await game.openWithHeldClock();
  await game.play();
  await game.answer('wrong');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeVisible();
  await game.wait(2300);
  await expect(game.run).not.toHaveAttribute('data-moment');
  await expect(page.getByRole('dialog')).toBeVisible();
});
