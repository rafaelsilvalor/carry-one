import addSub from '../scenarios/climb-add-sub.json' with { type: 'json' };
import allAreas from '../scenarios/climb-all-areas.json' with { type: 'json' };
import { expect, test } from './fixtures';
import { Game } from './game';
import { useLetters } from './inspect';
import { portuguese } from './texts';

test('offers the easiest climb on the first visit, and says each one to a screen reader', async ({ page }) => {
  const game = new Game(page);
  const { text } = game.texts;
  await game.open();
  const group = page.getByRole('group', { name: text('start.choices') });
  await expect(group.getByRole('radio', { checked: true })).toHaveCount(1);
  await expect(game.climb(addSub)).toBeChecked();
  await expect(game.climb(allAreas)).not.toBeChecked();
  for (const climb of [addSub, allAreas]) {
    const description = `${climb.description.en} ${text('start.noRecord')}`;
    await expect(game.climb(climb)).toHaveAccessibleDescription(description);
  }
});

test('chooses with the keyboard only, plays with Enter, and plays the same climb again', async ({ page }) => {
  const game = new Game(page);
  await game.openWithHeldClock();
  await page.keyboard.press('Shift+Tab');
  await expect(game.climb(addSub)).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(game.climb(allAreas)).toBeChecked();
  await expect(game.climb(allAreas)).toBeFocused();

  const rungs = game.texts.text('result.rungOf', { rung: 1, rungs: allAreas.rungs.length });
  // From the choice itself, without going back to the button.
  await game.play();
  await game.playUntilThirdMistake(1);
  await expect(game.result).toContainText(rungs);
  await game.play();
  await game.playUntilThirdMistake(0);
  await expect(game.result).toContainText(rungs);
  await expect(game.result.getByRole('definition').filter({ hasText: allAreas.name.en })).toBeVisible();
  await game.goToStart();
  await expect(game.climb(allAreas)).toBeChecked();
});

test('ignores on a choice the Enter meant for the screen before, and one held down', async ({ page }) => {
  const game = new Game(page);
  await game.openWithHeldClock();
  await game.play();
  await game.playUntilThirdMistake(0);
  await game.wait(1000);
  await game.button('result.toStart').click();
  await game.isReady();
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Enter');
  await expect(game.climb(addSub)).toBeFocused();
  // An arrow is a choice, and the mark goes with the focus.
  await page.keyboard.press('ArrowDown');
  await expect(game.climb(allAreas)).toBeFocused();
  await expect(game.climb(allAreas)).toBeChecked();
  await page.keyboard.press('ArrowUp');
  await expect(game.climb(addSub)).toBeChecked();

  await game.wait(1000);
  await game.climb(addSub).dispatchEvent('keydown', { key: 'Enter', repeat: true });
  await expect(game.climb(addSub)).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(game.run).toBeVisible();
});

test('marks the last choice after a reload, and the easiest when that climb is gone', async ({ page }) => {
  const game = new Game(page);
  await game.open();
  await game.chooseNextClimb();
  await game.reload();
  await expect(game.climb(allAreas)).toBeChecked();

  await page.evaluate(() => {
    for (const key of Object.keys(localStorage)) localStorage.setItem(key, 'climb-that-is-gone');
  });
  await game.reload();
  await expect(game.climb(addSub)).toBeChecked();
});

test('keeps a record for each climb', async ({ page }) => {
  const game = new Game(page);
  const recordOf = (climb: typeof addSub | typeof allAreas) =>
    game.choices.filter({ has: game.climb(climb) }).locator('.choice-standing');
  const { text, number } = game.texts;
  const written = (total: number) => `${text('start.record')} ${number(total)}`;
  await game.openWithHeldClock();

  await game.chooseNextClimb();
  await game.play();
  await game.playUntilThirdMistake(2);
  const all = await game.sum();
  await game.goToStart();
  await expect(game.climb(allAreas)).toHaveAccessibleDescription(`${allAreas.description.en} ${written(all.total)}`);
  await expect(recordOf(addSub)).toHaveText(text('start.noRecord'));

  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('ArrowUp');
  await expect(game.climb(addSub)).toBeChecked();
  await game.play();
  await game.playUntilThirdMistake(4);
  await expect(game.standing).toHaveText(text('result.firstRecord'));
  const adding = await game.sum();
  expect(adding.total).not.toBe(all.total);

  await game.reload();
  await expect(game.climb(addSub)).toHaveAccessibleDescription(`${addSub.description.en} ${written(adding.total)}`);
  await expect(game.climb(allAreas)).toHaveAccessibleDescription(`${allAreas.description.en} ${written(all.total)}`);
});

test('says the record to a screen reader with the word and the number apart', async ({ page }) => {
  const game = new Game(page);
  const { text, number } = game.texts;
  await game.openWithHeldClock();
  await game.play();
  await game.playUntilThirdMistake(2);
  const { total } = await game.sum();
  await game.goToStart();
  await expect(game.climb(addSub)).toBeChecked();
  // What the browser itself computes: Playwright has its own way, which adds the space.
  const browser = await page.context().newCDPSession(page);
  const described = async () => {
    const { nodes } = await browser.send('Accessibility.getFullAXTree');
    return nodes.filter(({ role }) => role?.value === 'radio').map(({ description }) => String(description?.value));
  };
  const written = `${addSub.description.en} ${text('start.record')} ${number(total)}`;
  await expect.poll(async () => (await described())[0]).toBe(written);
});

test.describe('in Portuguese, with the longer names', () => {
  test.use({ locale: 'pt-BR' });

  for (const [width, height] of [[640, 700], [800, 600], [820, 1180], [1280, 800]] as const) {
    test(`does not move the choices when the records come, at ${width} by ${height}`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await page.addInitScript(() => {
        // A read that never ends. The test writes the records in its place.
        IDBFactory.prototype.open = () => ({}) as IDBOpenDBRequest;
      });
      const game = new Game(page, portuguese);
      await page.goto('');
      await expect(game.climb(addSub)).toBeChecked();
      await page.evaluate(() => document.fonts.ready);
      const places = () => game.choices.evaluateAll((rows) => rows.map((row) => row.getBoundingClientRect().toJSON() as DOMRect));
      const records = page.locator('.choice-standing');
      const write = (written: string) =>
        records.evaluateAll((cells, text) => {
          for (const cell of cells) cell.textContent = text;
        }, written);
      await expect(records.first()).toBeEmpty();
      const isStill = async (letters: string) => {
        const waiting = await places();
        await write(portuguese.text('start.noRecord'));
        expect(await places(), letters).toEqual(waiting);
        await write('');
      };
      await isStill('of this device');
      for (const letters of ['narrow', 'wide'] as const) {
        await useLetters(page, letters);
        await isStill(letters);
      }
    });
  }
});

test.describe('on a phone on its side', () => {
  test.use({ viewport: { width: 568, height: 320 } });

  test('shows every climb above the action', async ({ page }) => {
    const game = new Game(page);
    await game.open();
    const action = await game.playButton.boundingBox();
    for (const row of await game.choices.all()) {
      const box = await row.boundingBox();
      expect((box?.y ?? 0) + (box?.height ?? Infinity)).toBeLessThanOrEqual(action?.y ?? 0);
    }
  });
});

test('climbs every area to the top', async ({ page }) => {
  const game = new Game(page);
  await game.openWithHeldClock();
  await game.chooseNextClimb();
  await game.play();
  const answers = allAreas.rungs.length * addSub.levelUp.hits;
  let gained = 0;
  for (let i = 0; i < answers; i++) {
    expect(await game.answer('right')).not.toBe('miss');
    gained += await game.gain();
  }
  await game.isEnded();
  await expect(game.result.getByRole('heading')).toHaveText(game.texts.text('result.top'));
  const { points, total } = await game.sum();
  expect(points).toBe(gained);
  await game.goToStart();
  await expect(game.climb(allAreas)).toBeChecked();
  expect(await game.recordTotal()).toBe(total);
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 320, height: 568 }, hasTouch: true, isMobile: true });

  test('says at once, over the list, that the records cannot be read, and still lets choose', async ({ page }) => {
    await page.addInitScript(() => {
      IDBFactory.prototype.open = () => {
        throw new DOMException('Blocked', 'SecurityError');
      };
    });
    const game = new Game(page, undefined, 'touch');
    await page.goto('');
    const problem = page.getByRole('alert');
    await expect(problem).toContainText(game.texts.text('start.recordFailed'));
    const bottom = await problem.evaluate((element) => element.getBoundingClientRect().bottom);
    expect(bottom).toBeLessThan((await game.playButton.boundingBox())?.y ?? 0);
    await game.chooseNextClimb();
    await expect(game.climb(allAreas)).toBeChecked();
  });

  test('chooses by touch anywhere on the row, and plays that climb', async ({ page }) => {
    const game = new Game(page, undefined, 'touch');
    await game.open();
    for (const row of await game.choices.all()) expect((await row.boundingBox())?.height).toBeGreaterThanOrEqual(44);
    await game.choices.filter({ hasText: allAreas.description.en }).locator('.choice-standing').tap();
    await expect(game.climb(allAreas)).toBeChecked();
    await game.play();
    await game.playUntilThirdMistake(1);
    await expect(game.result).toContainText(
      game.texts.text('result.rungOf', { rung: 1, rungs: allAreas.rungs.length }),
    );
  });
});
