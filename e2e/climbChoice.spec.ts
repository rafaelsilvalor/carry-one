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
  await game.isMarked('again');
  await expect(game.playButton).toHaveAccessibleName(text('menu.begin'));
  await expect(game.playButton).toHaveAccessibleDescription(`${addSub.name.en}. ${addSub.description.en} ${text('start.noRecord')}`);
  await game.goTo('play', 'arcade', 'climb', addSub.id);
  await expect(page.getByRole('group', { name: text('menu.climb') }).getByRole('button')).toHaveCount(2);
  for (const climb of [addSub, allAreas]) {
    await expect(game.climb(climb)).toHaveAccessibleName(climb.name.en);
    await expect(game.climb(climb)).toHaveAccessibleDescription(`${climb.description.en} ${text('start.noRecord')}`);
  }
});

test('chooses with the keyboard only, plays with Enter, and plays the same climb again', async ({ page }) => {
  const game = new Game(page);
  await game.openWithHeldClock();
  for (const key of ['ArrowDown', 'Enter', 'Enter', 'Enter', 'ArrowDown']) await page.keyboard.press(key);
  await expect(game.climb(allAreas)).toBeFocused();
  await game.isMarked(allAreas.id);

  const rungs = game.texts.text('result.rungOf', { rung: 1, rungs: allAreas.rungs.length });
  await game.play();
  await game.playUntilThirdMistake(1);
  await expect(game.result).toContainText(rungs);
  await game.play();
  await game.playUntilThirdMistake(0);
  await expect(game.result).toContainText(rungs);
  await expect(game.result.getByRole('definition').filter({ hasText: allAreas.name.en })).toBeVisible();
  await game.goToStart();
  await game.isMarked(allAreas.id);
});

test('ignores the Enter meant for the screen before, and one held down', async ({ page }) => {
  const game = new Game(page);
  await game.openWithHeldClock();
  await game.play();
  await game.playUntilThirdMistake(0);
  await game.wait(1000);
  await game.button('result.toStart').click();
  await game.isReady();
  await page.keyboard.press('Enter');
  await expect(game.line('again')).toBeFocused();
  // The arrows work at once.
  await page.keyboard.press('ArrowDown');
  await expect(game.line('play')).toBeFocused();
  await page.keyboard.press('ArrowUp');
  await game.isMarked('again');

  await game.wait(1000);
  await page.keyboard.down('Shift');
  await page.keyboard.up('Shift');
  const isStopped = await game.line('again').evaluate((line) => !line.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', repeat: true, bubbles: true, cancelable: true })));
  expect(isStopped).toBe(true);
  await page.keyboard.press('Enter');
  await expect(game.run).toBeVisible();
});

test('goes on with the last climb after a reload, and with the easiest when that climb is gone', async ({ page }) => {
  const game = new Game(page);
  await game.open();
  await game.chooseNextClimb();
  await game.play();
  await game.reload();
  await expect(game.playButton).toHaveAccessibleName(game.texts.text('menu.again'));
  await expect(game.playButton).toHaveAccessibleDescription(new RegExp(`^${allAreas.name.en}\\.`));

  await page.evaluate(() => {
    for (const key of Object.keys(localStorage)) localStorage.setItem(key, 'climb-that-is-gone');
  });
  await game.reload();
  await expect(game.playButton).toHaveAccessibleDescription(new RegExp(`^${addSub.name.en}\\.`));
});

test('keeps a record for each climb', async ({ page }) => {
  const game = new Game(page);
  const { text, number } = game.texts;
  const says = async (climb: typeof addSub | typeof allAreas, record: string) =>
    expect(game.climb(climb)).toHaveAccessibleDescription(`${climb.description.en} ${record}`);
  const written = (total: number) => `${text('start.record')} ${number(total)}`;
  await game.openWithHeldClock();

  await game.chooseNextClimb();
  await game.play();
  await game.playUntilThirdMistake(2);
  const all = await game.sum();
  await game.goToStart();
  await says(allAreas, written(all.total));
  await says(addSub, text('start.noRecord'));

  await page.keyboard.press('ArrowUp');
  await game.isMarked(addSub.id);
  await game.play();
  await game.playUntilThirdMistake(4);
  await expect(game.standing).toHaveText(text('result.firstRecord'));
  const adding = await game.sum();
  expect(adding.total).not.toBe(all.total);

  await game.reload();
  await game.goTo('play', 'arcade', 'climb', addSub.id);
  await says(addSub, written(adding.total));
  await says(allAreas, written(all.total));
});

test('says the record to a screen reader with the word and the number apart', async ({ page }) => {
  const game = new Game(page);
  const { text, number } = game.texts;
  await game.openWithHeldClock();
  await game.play();
  await game.playUntilThirdMistake(2);
  const { total } = await game.sum();
  await game.goToStart();
  // What the browser itself computes: Playwright has its own way, which adds the space.
  const browser = await page.context().newCDPSession(page);
  const described = async () => {
    const { nodes } = await browser.send('Accessibility.getFullAXTree');
    return nodes.filter(({ role }) => role?.value === 'button').map(({ description }) => String(description?.value));
  };
  const written = `${addSub.name.en}. ${addSub.description.en} ${text('start.record')} ${number(total)}`;
  await expect.poll(async () => (await described())[0]).toBe(written);
});

test.describe('in Portuguese, with the longer names', () => {
  test.use({ locale: 'pt-BR' });

  for (const [width, height] of [[640, 700], [800, 600], [820, 1180], [1280, 800]] as const) {
    test(`does not move the lines when the records come, at ${width} by ${height}`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await page.addInitScript(() => {
        // A read that never ends. The test writes the records in its place.
        IDBFactory.prototype.open = () => ({}) as IDBOpenDBRequest;
      });
      const game = new Game(page, portuguese);
      await page.goto('');
      await game.goTo('play', 'arcade', 'climb', addSub.id);
      await page.evaluate(() => document.fonts.ready);
      await page.evaluate(() => Promise.all(document.getAnimations().map(({ finished }) => finished)));
      const places = () => game.choices.evaluateAll((rows) => rows.map((row) => row.getBoundingClientRect().toJSON() as DOMRect));
      const records = page.locator('.menu-standing');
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
  await game.isMarked(allAreas.id);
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
    await expect(problem).toBeInViewport({ ratio: 1 });
    await game.chooseNextClimb();
    await game.isMarked(allAreas.id);
    await game.playButton.tap();
    await game.question();
  });

  test('takes two quick taps on the way to a climb for two', async ({ page }) => {
    const game = new Game(page, undefined, 'touch');
    await game.open();
    for (const id of ['play', 'arcade', 'climb']) {
      await game.line(id).tap();
      // Faster than what the browser takes for two single taps, and slower than a double one.
      await page.waitForTimeout(350);
    }
    await expect(game.climb(addSub)).toBeVisible();
  });

  test('opens by touch anywhere on the line, and plays that climb', async ({ page }) => {
    const game = new Game(page, undefined, 'touch');
    await game.open();
    await game.goTo('play', 'arcade', 'climb', addSub.id);
    for (const row of await game.choices.all()) expect((await row.boundingBox())?.height).toBeGreaterThanOrEqual(44);
    const row = await game.choices.last().boundingBox();
    await page.touchscreen.tap((row?.x ?? 0) + (row?.width ?? 0) - 8, (row?.y ?? 0) + 8);
    await game.question();
    await game.wait(1000);
    await game.playUntilThirdMistake(1);
    await expect(game.result).toContainText(
      game.texts.text('result.rungOf', { rung: 1, rungs: allAreas.rungs.length }),
    );
  });
});
