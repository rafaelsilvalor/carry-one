import type { Locator } from '@playwright/test';
import { expect, test } from './fixtures';
import { TrainingGame } from './trainingGame';

/** The places of the standard layout, with the names of an Xbox pad. */
const places = { a: 0, b: 1, x: 2, y: 3, lb: 4, rb: 5, lt: 6, rt: 7, view: 8, menu: 9, up: 12, down: 13, left: 14, right: 15 } as const;
type Button = keyof typeof places;

const digitButtons: readonly Button[] = ['rb', 'left', 'up', 'right', 'down', 'lb', 'x', 'y', 'b', 'a'];
const hands = { left: ['left', 'up', 'right', 'down', 'lb'], right: ['x', 'y', 'b', 'a', 'rb'] } as const;

const ways = ['digits', 'soroban'] as const;
type Way = (typeof ways)[number];

/** Plays with a made-up pad and nothing else, with the clock held. */
class PadGame extends TrainingGame {
  way: Way = 'digits';

  async openWithPad(way: Way = 'digits'): Promise<void> {
    this.way = way;
    await this.page.addInitScript((chosen) => {
      if (localStorage.getItem('carry-one.pad') === null) localStorage.setItem('carry-one.pad', chosen);
      const pad = { connected: true, mapping: 'standard', axes: [0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) };
      Object.assign(window, { pad });
      navigator.getGamepads = () => [pad as unknown as Gamepad];
    }, way);
    await this.openWithHeldClock();
    await this.wait(1000);
  }

  async hold(...buttons: Button[]): Promise<void> {
    await this.change(buttons, true);
  }

  async letGo(...buttons: Button[]): Promise<void> {
    await this.change(buttons, false);
  }

  private async change(buttons: readonly Button[], isDown: boolean): Promise<void> {
    await this.page.evaluate(
      ([at, pressed]) => {
        for (const place of at) Object.assign(window.pad.buttons[place] ?? {}, { pressed, value: pressed ? 1 : 0 });
      },
      [buttons.map((button) => places[button]), isDown] as const,
    );
    await this.wait(40);
  }

  /** All of them together. */
  async tapPad(...buttons: Button[]): Promise<void> {
    await this.hold(...buttons);
    await this.letGo(...buttons);
  }

  /** Down the lines, and in. */
  async walk(...way: string[]): Promise<void> {
    for (const id of way) {
      const marked = this.page.locator('.menu-row[data-marked]');
      for (let i = 0; i < 6 && (await marked.getAttribute('data-id')) !== id; i++) await this.tapPad('down');
      await this.isMarked(id);
      await this.tapPad('a');
      await this.wait(1000);
    }
  }

  async pressWithPad(button: Locator): Promise<void> {
    await this.wait(1000);
    for (const direction of ['down', 'down', 'down', 'up', 'up', 'up', 'right', 'left'] as const) {
      if (await button.evaluate((element) => element === document.activeElement)) break;
      await this.tapPad(direction);
    }
    await expect(button).toBeFocused();
    await this.tapPad('a');
  }

  override async type(answer: number): Promise<void> {
    if (this.way === 'digits') {
      for (const digit of String(answer)) await this.tapPad(digitButtons[Number(digit)] ?? 'rb');
      return;
    }
    const chord = (digit: number, [one, two, three, four, five]: (typeof hands)[keyof typeof hands]): Button[] => {
      const bead = [undefined, one, two, three, four][digit % 5];
      return [...(bead === undefined ? [] : [bead]), ...(digit > 4 ? [five] : [])];
    };
    const [units, tens, hundreds, thousands] = [0, 1, 2, 3].map((place) => Math.floor(answer / 10 ** place) % 10) as [number, number, number, number];
    if (answer > 99) await this.tapPad('lt', ...chord(thousands, hands.left), ...chord(hundreds, hands.right));
    // As a person does, with both hands.
    await this.tapPad(...chord(tens, hands.left), ...chord(units, hands.right));
    await expect(this.run.locator('.run-answer')).toHaveAttribute('aria-label', new RegExp(` ${answer}$`));
  }

  protected override async confirm(): Promise<void> {
    await this.tapPad('rt');
  }

  async leaveWithPad(): Promise<void> {
    await this.tapPad('menu');
    const dialog = this.page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await this.pressWithPad(dialog.getByRole('button').last());
  }
}

declare global {
  interface Window {
    pad: { connected: boolean; mapping: string; axes: number[]; buttons: { pressed: boolean }[] };
  }
}

for (const way of ways) {
  test.describe(`with a pad, in ${way}`, () => {
    test('plays a Climb to the end', async ({ page }) => {
      const game = new PadGame(page);
      await game.openWithPad(way);
      await game.walk('play', 'arcade', 'climb', 'climb-add-sub');
      for (let i = 0; i < 6; i++) expect(await game.answer('right')).not.toBe('miss');
      for (let i = 0; i < 3; i++) expect(await game.answer('wrong')).toBe('miss');
      await expect(async () => {
        await game.wait(500);
        await expect(game.result).toBeVisible({ timeout: 100 });
      }).toPass();
      // And A plays again.
      await game.wait(1000);
      await game.tapPad('a');
      await game.question();
    });

    test('plays a Sprint to the end', async ({ page }) => {
      const game = new PadGame(page);
      await game.openWithPad(way);
      await game.walk('play', 'arcade', 'sprint', 'sprint-hard');
      for (let i = 0; i < 4; i++) expect(await game.answer('right')).not.toBe('miss');
      await game.wait(120_000);
      await expect(game.result).toBeVisible();
    });

    test('takes the placement test and the Training, with the help after a mistake', async ({ page }) => {
      const game = new PadGame(page);
      await game.openWithPad(way);
      await game.walk('play', 'training', 'test');
      await game.pressWithPad(page.locator('.placement-intro .play'));
      const end = page.locator('.placement-end');
      for (let i = 0; i < 12 && (await end.count()) === 0; i++) {
        await game.answer('wrong');
        await game.wait(2600);
      }
      await expect(end).toBeVisible();

      await game.pressWithPad(end.locator('.play'));
      await game.pressWithPad(page.locator('.training-home .play'));
      await game.question();
      expect(await game.answer('right')).not.toBe('miss');
      expect(await game.answer('wrong')).toBe('miss');
      await game.wait(1000);
      await expect(game.button('help.continue')).toBeFocused();
      await game.tapPad('a');
      await game.question();
      // The one that pressed "go on" was not an answer.
      await expect(game.run.locator('.run-answer')).toHaveAttribute('aria-label', /answer\s*$/);
      await game.skip(600_000);
      await game.answer('right');
      await game.isEnded();
    });
  });
}

test('erases, and leaves with the button for it', async ({ page }) => {
  const game = new PadGame(page);
  await game.openWithPad();
  await game.walk('again');
  await game.question();
  const answer = game.run.locator('.run-answer');
  await game.tapPad('left');
  await game.tapPad('up');
  await expect(answer).toHaveAttribute('aria-label', / 12$/);
  await game.tapPad('lt');
  await expect(answer).toHaveAttribute('aria-label', / 1$/);
  await game.tapPad('right');
  await game.tapPad('view');
  await expect(answer).toHaveAttribute('aria-label', /answer\s*$/);
  // B is a digit here, and does not leave.
  await game.tapPad('b');
  await expect(answer).toHaveAttribute('aria-label', / 8$/);
  // It goes back to the question with what was typed.
  await game.tapPad('menu');
  await expect(page.getByRole('dialog')).toBeVisible();
  await game.wait(1000);
  await game.tapPad('b');
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(answer).toHaveAttribute('aria-label', / 8$/);
  await game.leaveWithPad();
  await expect(game.result).toBeVisible();
});

test('moves nothing when a pad comes, and gives the keys back to the keyboard', async ({ page }) => {
  const game = new PadGame(page);
  for (const way of ways) {
    await page.evaluate(() => 0);
    if (way === 'soroban') await page.evaluate(() => localStorage.setItem('carry-one.pad', 'soroban'));
    if (way === 'digits') await game.openWithPad(way);
    else await page.reload();
    await game.wait(1000);
    await page.keyboard.press('Enter');
    await game.question();
    const placesNow = () => page.locator('.run-stage, .run-corner, .run-question, .run-answer, .run-leave, .run-keys').evaluateAll((all) => all.map((one) => JSON.stringify(one.getBoundingClientRect())));
    const before = await placesNow();
    await expect(page.locator('.run-pad')).toHaveCount(0);
    await game.tapPad('left');
    const over = page.locator('.run-pad');
    await expect(over).toHaveAttribute('data-way', way);
    expect(await placesNow()).toEqual(before);
    const same = await page.evaluate(() => ['.run-keys', '.run-pad'].map((name) => JSON.stringify(document.querySelector(name)?.getBoundingClientRect())));
    expect(same[1]).toBe(same[0]);
    await page.keyboard.press('3');
    await expect(over).toHaveCount(0);
  }
});

test('chooses the way in the menu, which only has it with a pad', async ({ page }) => {
  const game = new PadGame(page);
  await game.openWithPad();
  await game.walk('system', 'settings', 'pad');
  const setting = game.setting('pad.way');
  await expect(setting).toHaveAttribute('aria-valuetext', 'Numbers');
  await game.tapPad('right');
  await expect(setting).toHaveAttribute('aria-valuetext', 'Soroban');
  await game.reload();
  await game.wait(1000);
  await game.walk('again');
  await game.question();
  await game.tapPad('lb', 'up', 'x');
  await expect(game.run.locator('.run-answer')).toHaveAttribute('aria-label', / 71$/);

  const other = await page.context().newPage();
  const without = new TrainingGame(other);
  await without.open();
  await without.goTo('system', 'settings', 'language');
  await expect(other.locator('.menu-row[data-id="pad"]')).toHaveCount(0);
});

const guides = ['bar', 'drawing', 'both', 'none'] as const;

test('shows the help that the person chose, and the question stays where it is', async ({ page }) => {
  const game = new PadGame(page);
  await game.openWithPad();
  await game.walk('system', 'settings', 'pad');
  await game.tapPad('down');
  const setting = game.setting('pad.guide');
  await expect(setting).toHaveAttribute('aria-valuetext', 'Bar');
  for (const name of ['Drawing', 'Both', 'None', 'Bar']) {
    await game.tapPad('right');
    await expect(setting).toHaveAttribute('aria-valuetext', name);
  }

  let before: string[] | undefined;
  for (const guide of guides) {
    await page.evaluate((chosen) => localStorage.setItem('carry-one.pad-guide', chosen), guide);
    await game.reload();
    await game.wait(1000);
    await game.walk('again');
    await game.question();
    await game.tapPad('left');
    await expect(game.run.locator('.run-answer')).toHaveAttribute('aria-label', / 1$/);
    const hasBar = guide === 'bar' || guide === 'both';
    const hasDrawing = guide === 'drawing' || guide === 'both';
    await expect(page.locator('.run-pad').filter({ visible: true })).toHaveCount(hasBar ? 1 : 0);
    await expect(page.locator('.run-keys').filter({ visible: true })).toHaveCount(hasBar ? 1 : 0);
    await expect(page.locator('.pad-drawing').filter({ visible: true })).toHaveCount(hasDrawing ? 1 : 0);
    await expect(page.locator('.pad-menu')).toHaveCount(guide === 'none' ? 0 : 1);
    const now = await page.locator('.run-question, .run-answer').evaluateAll((all) => all.map((one) => JSON.stringify(one.getBoundingClientRect())));
    before ??= now;
    expect(now, guide).toEqual(before);
    // Who goes back to the keyboard or to the screen finds the keys again.
    await page.keyboard.press('3');
    await expect(page.locator('.run-keys')).toBeVisible();
    await expect(page.locator('.pad-drawing')).toHaveCount(0);
  }
});

test('has the buttons of the drawing in the size that the person chose, and only asks with a drawing', async ({ page }) => {
  const game = new PadGame(page);
  await game.openWithPad();
  await game.walk('system', 'settings', 'pad');
  const size = game.setting('pad.size');
  await expect(size).toHaveCount(0);
  await game.tapPad('down');
  await game.tapPad('right');
  await game.tapPad('down');
  await expect(size).toHaveAttribute('aria-valuetext', 'Larger');
  await game.tapPad('right');
  await expect(size).toHaveAttribute('aria-valuetext', 'True size');
  await game.reload();
  await game.wait(1000);
  await game.walk('again');
  await game.question();
  await game.tapPad('left');
  await expect(page.locator('.pad-drawing')).toHaveAttribute('data-size', 'real');
});

test('changes the way to write in the middle of a run, with the pad', async ({ page }) => {
  const game = new PadGame(page);
  await game.openWithPad();
  await game.walk('again');
  await game.question();
  const question = await game.run.locator('.run-question').textContent();
  await game.tapPad('menu');
  await game.tapPad('down');
  await game.tapPad('a');
  for (let i = 0; i < 3; i++) await game.tapPad('down');
  await expect(page.locator('.menu-row[data-marked]')).toHaveAttribute('data-id', 'pad');
  await game.tapPad('a');
  await game.tapPad('right');
  await expect(game.setting('pad.way')).toHaveAttribute('aria-valuetext', 'Soroban');
  await game.tapPad('b');
  await game.tapPad('b');
  await expect(page.locator('dialog[open]')).toHaveCount(1);
  await game.tapPad('b');
  await expect(page.locator('dialog[open]')).toHaveCount(0);
  // The news that the menu closed comes a moment later.
  await expect(page.locator('.run-pad')).toBeVisible();
  await game.tapPad('lb', 'up', 'x');
  await expect(game.run.locator('.run-answer')).toHaveAttribute('aria-label', / 71$/);
  expect(await game.run.locator('.run-question').textContent()).toBe(question);
});

test('lights on the drawing what is held', async ({ page }) => {
  const game = new PadGame(page);
  await game.openWithPad('soroban');
  await page.evaluate(() => localStorage.setItem('carry-one.pad-guide', 'drawing'));
  await game.reload();
  await game.wait(1000);
  await game.walk('again');
  await game.question();
  const lit = () => page.locator('.pad-button[data-held]').evaluateAll((all) => all.map((one) => one.getAttribute('data-button')).sort());
  await game.hold('lt', 'up', 'a');
  expect(await lit()).toEqual(['a', 'lt', 'up']);
  await expect(page.locator('.pad-hand')).toHaveText(['thousands', 'hundreds']);
  await game.letGo('lt', 'up', 'a');
  expect(await lit()).toEqual([]);
  await expect(page.locator('.pad-hand')).toHaveText(['tens', 'units']);
});

for (const chosenTheme of ['blue', 'mix'] as const) {
  test.describe(`the drawing in ${chosenTheme}`, () => {
    test.use({ chosenTheme });
    for (const [width, height] of [[1280, 800], [1920, 1080], [1366, 650], [800, 600]] as const) {
      test(`covers nothing at ${width}x${height}`, async ({ page }) => {
        await page.setViewportSize({ width, height });
        const game = new PadGame(page);
        await game.openWithPad();
        for (const guide of ['drawing', 'both'] as const) {
          await page.evaluate((chosen) => localStorage.setItem('carry-one.pad-guide', chosen), guide);
          await game.reload();
          await game.wait(1000);
          await game.walk('again');
          await game.question();
          // The longest wrong answer, and what is said about it
          for (let i = 0; i < 4; i++) await game.tapPad('lb');
          await game.tapPad('rt');
          await expect(page.locator('.run-said')).toBeVisible();
          const covered = await page.locator('.pad-drawing svg').evaluateAll((halves, isOver) => {
            const others = ['.run-answer i', '.run-question', '.run-said', ...(isOver ? ['.run-pad'] : [])].flatMap((name) => [...document.querySelectorAll(name)]);
            return halves.flatMap((half) => {
              const one = half.getBoundingClientRect();
              const isOut = one.left < 0 || one.right > innerWidth || one.bottom > innerHeight;
              const hit = others.filter((other) => {
                const box = other.getBoundingClientRect();
                return box.width > 0 && box.left < one.right && box.right > one.left && box.top < one.bottom && box.bottom > one.top;
              });
              return [...(isOut ? ['out of the screen'] : []), ...hit.map(({ className }) => className || 'cell')];
            });
          }, guide === 'both');
          expect(covered, guide).toEqual([]);
        }
      });
    }
  });
}

test('keeps the bar where the drawing does not fit', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 780 });
  const game = new PadGame(page);
  await game.openWithPad();
  await page.evaluate(() => localStorage.setItem('carry-one.pad-guide', 'drawing'));
  await game.reload();
  await game.wait(1000);
  await game.walk('again');
  await game.question();
  await game.tapPad('left');
  await expect(page.locator('.run-pad')).toBeVisible();
  await expect(page.locator('.pad-drawing')).toBeHidden();
});

for (const [width, height] of [[1280, 800], [1366, 600], [800, 600], [390, 780], [320, 568], [740, 360]] as const) {
  test(`fits every button on the screen at ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    const game = new PadGame(page);
    for (const way of ways) {
      if (way === 'digits') await game.openWithPad(way);
      else {
        await page.evaluate(() => localStorage.setItem('carry-one.pad', 'soroban'));
        await page.reload();
      }
      await game.wait(1000);
      await game.walk('again');
      await game.question();
      await game.tapPad('view');
      const cut = await page.locator('.run-pad span, .run-pad small').evaluateAll((all) =>
        all.flatMap((one) => {
          const box = one.getBoundingClientRect();
          const isOut = box.left < -0.5 || box.right > innerWidth + 0.5 || box.bottom > innerHeight + 0.5;
          const kbd = one.querySelector('kbd')?.getBoundingClientRect();
          const words = document.createRange();
          words.selectNodeContents(one.firstChild ?? one);
          const text = words.getBoundingClientRect();
          const isOver = kbd !== undefined && text.width > 0 && text.right > kbd.left + 1 && text.top < kbd.bottom - 3 && text.left < kbd.right;
          return isOut || one.scrollWidth > one.clientWidth + 1 || isOver ? [`${one.textContent} ${Math.round(box.width)}x${Math.round(box.height)}`] : [];
        }),
      );
      expect(cut, way).toEqual([]);
    }
  });
}
