import hard from '../scenarios/sprint-hard.json' with { type: 'json' };
import light from '../scenarios/sprint-light.json' with { type: 'json' };
import medium from '../scenarios/sprint-medium.json' with { type: 'json' };
import { expect, test } from './fixtures';
import { brokenTexts } from './inspect';
import { SprintGame, sprints } from './sprintGame';
import { portuguese } from './texts';

for (const chosenTheme of ['mix', 'blue']) {
  test.describe(`with ${chosenTheme}`, () => {
    test.use({ chosenTheme });

    test('keeps a record for each difficulty, and brings the last choice back', async ({ page }) => {
      const game = new SprintGame(page);
      await game.openWithHeldClock();
      await game.choose(medium);
      for (const sprint of sprints) await expect(game.difficulty(sprint)).toHaveAccessibleDescription(new RegExp(`${game.texts.text('start.noRecord')}$`));
      await page.keyboard.press('Enter');
      await game.wait(1000);
      for (let i = 0; i < 3; i++) await game.answer('right');
      await game.answer('wrong');
      await game.question();
      await game.waitUntil(1);
      await game.wait(1000);
      await game.isEnded();
      await expect(game.result.getByRole('heading')).toHaveText(game.texts.text('result.time'));
      await expect(game.result).toContainText(game.texts.text('result.hitsOf', { hits: 3, answers: 4 }));
      await expect(game.result).toContainText(game.texts.text('result.fewForBonus', { answers: light.answersForBonus }));
      await expect(game.result).toContainText(`Sprint ${medium.name.en}`);
      await expect(game.standing).toHaveText(game.texts.text('result.firstRecord'));
      for (const key of ['result.typicalTime', 'result.weakPoint'] as const) await expect(game.result).toContainText(game.texts.text(key));
      const { total, bonus } = await game.sum();
      expect(bonus).toBe(0);

      await game.goToStart();
      await expect(game.difficulty(medium)).toHaveAccessibleDescription(new RegExp(`${game.texts.text('start.record')} ${game.texts.number(total)}$`));
      await expect(game.difficulty(light)).toHaveAccessibleDescription(new RegExp(`${game.texts.text('start.noRecord')}$`));
      await game.reload();
      await expect(game.playButton).toHaveAccessibleDescription(new RegExp(`^Sprint: ${medium.name.en}\\. .* ${game.texts.number(total)}$`));
      // The mark goes to what was played last.
      await game.goTo('play', 'arcade', 'sprint');
      await page.keyboard.press('Enter');
      await game.isMarked(medium.id);
    });
  });
}

test('plays the two minutes to the end, and finds the record after a reload', async ({ page }) => {
  const game = new SprintGame(page);
  await game.openWithHeldClock();
  await game.choose(light);
  await game.play();
  let [hits, answers] = [0, 0];
  // As a person does: some seconds for each question, and one mistake.
  for (await game.question(); (await game.left()) > 8; await game.question()) {
    await game.skip(4000);
    const kind = answers === 5 ? 'wrong' : 'right';
    await game.answer(kind);
    answers++;
    if (kind === 'right') hits++;
  }
  expect(answers).toBeGreaterThan(light.answersForBonus);
  const points = await game.points();
  await game.waitUntil(1);
  await game.wait(1000);
  await game.isEnded();
  await expect(game.result.getByRole('heading')).toHaveText(game.texts.text('result.time'));
  await expect(game.result).toContainText(game.texts.text('result.hitsOf', { hits, answers }));
  const sum = await game.sum();
  expect(sum.points).toBe(points);
  expect(sum.bonus).toBeGreaterThan(0);
  expect(sum.total).toBe(sum.points + sum.bonus);
  await expect(game.standing).toHaveText(game.texts.text('result.firstRecord'));

  await game.reload();
  await game.choose(light);
  await expect(game.difficulty(light)).toHaveAccessibleDescription(new RegExp(`${game.texts.text('start.record')} ${game.texts.number(sum.total)}$`));
});

test('is chosen and played with the keys only', async ({ page }) => {
  const game = new SprintGame(page);
  await game.openWithHeldClock();
  for (const key of ['ArrowDown', 'ArrowRight', 'Enter', 'ArrowDown', 'Enter', 'ArrowDown']) await page.keyboard.press(key);
  await expect(game.difficulty(medium)).toBeFocused();
  await game.play();
  await expect(game.clock).toHaveText('2:00');
  await game.answer('right');
});

test('remembers the difficulty after another run', async ({ page }) => {
  const game = new SprintGame(page);
  await game.openWithHeldClock();
  await game.choose(hard);
  await game.play();
  await game.leave();
  await game.goToStart();
  await game.goTo('play', 'arcade', 'climb', 'climb-add-sub');
  await game.play();
  await game.reload();
  await expect(game.playButton).toHaveAccessibleDescription(/^Add and subtract\./);
  await game.openLine('play', 'arcade', 'sprint');
  await game.isMarked(hard.id);
});

test('takes the open question away at the end, and a late Enter neither counts nor leaves the result', async ({ page }) => {
  const game = new SprintGame(page);
  await game.openWithHeldClock();
  await game.choose(light);
  await game.play();
  await game.answer('right');
  await game.question();
  await page.keyboard.type('99');
  await game.waitUntil(1);
  // The Enter comes right after the end, still meant for the question.
  while ((await game.result.count()) === 0) await game.wait(50);
  await page.keyboard.press('Enter');
  await game.wait(1000);
  await game.isEnded();
  await expect(game.result).toContainText(game.texts.text('result.hitsOf', { hits: 1, answers: 1 }));
});

test('does not stop the clock while the person decides to leave, and leaving early sets no record', async ({ page }) => {
  const game = new SprintGame(page);
  await game.openWithHeldClock();
  await game.choose(light);
  await game.play();
  await game.answer('right');
  await game.question();
  const before = await game.left();
  await page.keyboard.press('Escape');
  await game.skip(20_000);
  expect(await game.left()).toBe(before - 20);
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await expect(game.standing).toHaveText(game.texts.text('result.leftRecord'));
});

test('says that the clock goes on over the settings of a run, and ends under them', async ({ page }) => {
  const game = new SprintGame(page);
  await game.openWithHeldClock();
  await game.choose(light);
  await game.play();
  await game.answer('right');
  await game.question();
  const before = await game.left();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog').getByRole('heading')).toHaveText(game.texts.text('pause.running'));
  await page.getByRole('button', { name: game.texts.text('menu.settings') }).click();
  const options = page.locator('.run-options');
  for (const level of ['image', 'theme']) {
    await expect(options.locator('.clock-notice')).toBeVisible();
    await expect(options.locator('.menu-row[data-marked]')).toHaveAttribute('data-id', level);
    if (level === 'image') await page.keyboard.press('Enter');
  }
  await game.skip(20_000);
  expect(await game.left()).toBe(before - 20);
  await game.skip(101_000);
  await game.isEnded();
  await expect(options).toHaveCount(0);
});

test('ends under the question to leave too', async ({ page }) => {
  const game = new SprintGame(page);
  await game.openWithHeldClock();
  await game.choose(light);
  await game.play();
  await game.answer('right');
  await game.question();
  await page.keyboard.press('Escape');
  await game.skip(121_000);
  await game.isEnded();
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('keeps counting with the page hidden, and goes straight to the result when it comes back late', async ({ page }) => {
  const game = new SprintGame(page);
  await game.openWithHeldClock();
  await game.choose(light);
  await game.play();
  await game.answer('right');
  await game.question();
  const show = (state: 'hidden' | 'visible') =>
    page.evaluate((visibility) => {
      Object.defineProperty(document, 'hidden', { configurable: true, value: visibility === 'hidden' });
      Object.defineProperty(document, 'visibilityState', { configurable: true, value: visibility });
      document.dispatchEvent(new Event('visibilitychange'));
    }, state);
  const before = await game.left();
  await show('hidden');
  await game.skip(30_000);
  await show('visible');
  expect(await game.left()).toBe(before - 30);
  await show('hidden');
  await game.skip(200_000);
  await show('visible');
  await game.isEnded();
  await expect(game.result).toContainText(game.texts.text('result.hitsOf', { hits: 1, answers: 1 }));
});

test('moves nothing while the clock goes, and says the time only a few times', async ({ page }) => {
  const game = new SprintGame(page);
  await game.openWithHeldClock();
  await game.choose(light);
  await game.play();
  const places = () =>
    page.locator('.run :is(.run-corner > p, .run-corner .digits i, .run-question, .run-answer, .run-keys button)').evaluateAll((all) =>
      all.map((element) => JSON.stringify(element.getBoundingClientRect())),
    );
  const said = game.run.locator('.run-corner [aria-live]');
  const heard: string[] = [];
  const first = await places();
  for (let i = 0; i < 119; i++) {
    await game.wait(1000);
    const words = (await said.textContent()) ?? '';
    if (words !== '' && words !== heard.at(-1)) heard.push(words);
    if (i % 20 === 0 || i > 112) expect(await places()).toEqual(first);
  }
  expect(heard).toEqual([60, 30, 10].map((seconds) => game.texts.text('run.saidTimeLeft', { seconds })));
});

test.describe('by touch, on the narrowest phone', () => {
  test.use({ viewport: { width: 320, height: 568 }, hasTouch: true, isMobile: true, locale: 'pt-BR' });

  test('chooses, plays and reads the result, with nothing cut', async ({ page }) => {
    const game = new SprintGame(page, portuguese, 'touch');
    await game.openWithHeldClock();
    await game.choose(light);
    const second = game.choices.nth(1);
    await expect(second).toBeInViewport({ ratio: 1 });
    expect((await second.boundingBox())?.height).toBeGreaterThanOrEqual(44);
    expect(await brokenTexts(page)).toEqual([]);
    await second.tap();
    await game.question();
    await game.wait(1000);
    await game.answer('right');
    await game.question();
    expect(await brokenTexts(page)).toEqual([]);
    await game.skip(121_000);
    await game.isEnded();
    expect(await brokenTexts(page)).toEqual([]);
  });
});

test('saves the whole run when the time ends under the last feedback, even if the page closes there', async ({ page }) => {
  const game = new SprintGame(page);
  await game.openWithHeldClock();
  await game.choose(light);
  await game.play();
  await game.answer('right');
  await game.question();
  await game.waitUntil(1);
  await game.answer('wrong');
  await game.wait(1200);
  await expect(game.run).toHaveAttribute('data-moment', 'miss');
  await expect(game.clock).toHaveText('0:00');
  await game.reload();
  await expect(game.playButton).toHaveAccessibleDescription(new RegExp(`^Sprint: ${light.name.en}.*${game.texts.text('start.record')} \\d`));
});

test('celebrates a new record in the same difficulty', async ({ page }) => {
  const game = new SprintGame(page);
  await game.openWithHeldClock();
  await game.choose(light);
  for (const hits of [1, 3]) {
    await game.play();
    for (let i = 0; i < hits; i++) await game.answer('right');
    await game.question();
    await game.skip(121_000);
    await game.isEnded();
  }
  await expect(game.standing).toContainText(game.texts.text('result.newRecord'));
});

test.describe('with forced colors', () => {
  test.use({ chosenTheme: 'blue', contextOptions: { forcedColors: 'active' } });

  test('tells the marked line apart', async ({ page }) => {
    const game = new SprintGame(page);
    await game.open();
    await game.choose(light);
    const outlines = () => game.choices.evaluateAll((all) => all.map((line) => getComputedStyle(line).outlineStyle));
    expect(await outlines()).toEqual(['solid', 'none', 'none']);
    await page.keyboard.press('ArrowDown');
    await expect(game.difficulty(medium)).toBeFocused();
    expect(await outlines()).toEqual(['none', 'solid', 'none']);
  });
});
