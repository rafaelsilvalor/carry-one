import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { Game } from './game';

/** Three ways to say the same. The pad is a made-up one, in the standard layout. */
const ways = ['arrows', 'WASD', 'gamepad'] as const;
type Way = (typeof ways)[number];
/** To leave a question, a pad has a button of its own: there, B writes a number. */
type Press = 'up' | 'down' | 'left' | 'right' | 'choose' | 'back' | 'leave';

const keys: Record<Exclude<Way, 'gamepad'>, Record<Press, string>> = {
  arrows: { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight', choose: 'Enter', back: 'Escape', leave: 'Escape' },
  WASD: { up: 'w', down: 's', left: 'a', right: 'd', choose: 'Enter', back: 'Escape', leave: 'Escape' },
};
const buttons: Record<Press, number> = { choose: 0, back: 1, up: 12, down: 13, left: 14, right: 15, leave: 9 };

declare global {
  interface Window {
    pad: { connected: boolean; mapping: string; axes: number[]; buttons: { pressed: boolean }[] };
  }
}

async function plugPad(page: Page): Promise<void> {
  await page.addInitScript(() => {
    window.pad = { connected: true, mapping: 'standard', axes: [0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false })) };
    navigator.getGamepads = () => [window.pad as unknown as Gamepad];
  });
}

/** Two frames each way, because the game reads the pad once in each. */
async function pressPad(page: Page, button: number): Promise<void> {
  await page.evaluate(async (at) => {
    const frames = () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
    const one = window.pad.buttons[at];
    if (one === undefined) return;
    one.pressed = true;
    await frames();
    one.pressed = false;
    await frames();
  }, button);
}

const presser = (page: Page, way: Way) => async (...presses: Press[]) => {
  for (const press of presses) {
    if (way === 'gamepad') await pressPad(page, buttons[press]);
    else await page.keyboard.press(keys[way][press]);
  }
};

const line = (page: Page, id: string) => page.locator(`.menu-row[data-id="${id}"] > .menu-mark`);
/** After this, a press on a new screen is no longer taken for one meant for the last. */
const settle = (page: Page) => page.waitForTimeout(700);

/** What a person sees to know where they are. */
async function expectMark(page: Page): Promise<void> {
  const seen = await page.evaluate(() => {
    const element = document.activeElement;
    const box = element?.closest('label, .menu-row')?.getBoundingClientRect() ?? element?.getBoundingClientRect();
    const over = box && document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
    const isCovered = over?.closest('.pad-hints, .screen-actions') != null && !over.contains(element) && element?.closest('.screen-actions') == null;
    return { isCovered, isSomewhere: element !== null && element !== document.body, isVisible: element?.matches(':focus-visible') };
  });
  expect(seen).toEqual({ isCovered: false, isSomewhere: true, isVisible: true });
}

for (const way of ways) {
  test.describe(`only with ${way}`, () => {
    for (const theme of ['blue', 'mix'] as const) {
      test.describe(`in ${theme}`, () => {
        test.use({ chosenTheme: theme });

        test('goes through the screens and back', async ({ page }) => {
          if (way === 'gamepad') await plugPad(page);
          const press = presser(page, way);
          const game = new Game(page);
          await game.open();
          const until = async (name: string, by: Press) => {
            const button = page.getByRole('button', { name, exact: true });
            for (let i = 0; i < 20 && !(await button.evaluate((it) => it === document.activeElement)); i++) await press(by);
            await expect(button).toBeFocused();
          };
          /** Up or down to a line of the level on the screen. */
          const to = async (id: string, by: Press = 'down') => {
            for (let i = 0; i < 8 && (await page.locator('.menu-row[data-marked]').getAttribute('data-id')) !== id; i++) await press(by);
            await expect(line(page, id)).toBeFocused();
            await expectMark(page);
          };

          // The settings, whose names change with the language
          await to('system', 'up');
          await press('choose', 'choose');
          await to('language');
          await press('right');
          const language = line(page, 'locale');
          await expect(language).toBeFocused();
          await expectMark(page);
          await press('left');
          await expect(language).toHaveAttribute('aria-valuetext', 'Português (Brasil)');
          await press('right');
          await expect(language).toHaveAttribute('aria-valuetext', 'English');
          await press('back');
          await to('audio', 'up');
          await press('choose');
          await press('right');
          await expect(line(page, 'sound')).not.toBeChecked();
          await press('choose');
          await expect(line(page, 'sound')).toBeChecked();
          await press('back', 'back');
          await expect(line(page, 'settings')).toBeFocused();

          // The credits
          await to('credits');
          await press('choose');
          await expect(page.locator('.credits')).toBeVisible();
          await settle(page);
          await press('back');
          await expect(line(page, 'credits')).toBeFocused();
          await settle(page);

          // The progress. To the left is also a way back.
          await press('left');
          await to('evolution', 'up');
          await press('choose', 'choose');
          await expect(page.locator('.evolution-map')).toBeVisible();
          await settle(page);
          await press('right', 'right');
          await expect(page.locator('.evolution-map :checked')).toBeFocused();
          await expectMark(page);
          await press('left', 'up', 'up');
          await until('Records', 'right');
          await press('choose');
          await press('down');
          await expect(page.locator('.evolution-run :focus')).toBeChecked();
          await press('back');
          await expect(page.locator('.start')).toBeVisible();
          await settle(page);

          // The Training
          await press('back');
          await to('play', 'up');
          await press('choose');
          await to('training');
          await press('choose');
          await to('train');
          await press('choose');
          await expect(page.locator('.training-home .play')).toBeFocused();
          await settle(page);
          await press('right');
          await expectMark(page);
          await press('back');
          await expect(page.locator('.start')).toBeVisible();
          await settle(page);

          // A run, the dialog and the result
          await press('back');
          await to('arcade');
          await press('choose');
          await to('climb');
          await press('choose');
          await to('climb-add-sub');
          await press('choose');
          await game.question();
          await press('leave');
          await expect(page.getByRole('dialog')).toBeVisible();
          await press('back');
          await expect(page.getByRole('dialog')).toBeHidden();
          await press('leave', 'down', 'down');
          await expect(page.getByRole('dialog').getByRole('button').last()).toBeFocused();
          await expectMark(page);
          await press('choose');
          await expect(page.locator('.result')).toBeVisible();
          await settle(page);
          await press('right');
          await expect(page.locator('.result .to-start')).toBeFocused();
          await press('back');
          await expect(page.locator('.start')).toBeVisible();
        });
      });
    }
  });
}

/** Everything that can be pressed is reached from where the screen opens, or it only works with a mouse. */
for (const { theme, size } of [
  { theme: 'blue', size: { width: 1280, height: 800 } },
  { theme: 'mix', size: { width: 1280, height: 800 } },
  { theme: 'mix', size: { width: 360, height: 740 } },
  { theme: 'blue', size: { width: 360, height: 740 } },
] as const) {
  test.describe(`${theme}, ${size.width} wide`, () => {
    test.use({ chosenTheme: theme, viewport: size });

    test('the arrows reach everything on each screen', async ({ page }) => {
      const game = new Game(page);
      await game.open();
      const check = async (screen: string, except: readonly string[] = []) => {
        const left = await page.evaluate(async () => {
          const all = () =>
            [...document.querySelectorAll<HTMLElement>('main :is(button, input, select, a[href], [role=slider])')].filter(
              (it) => it.checkVisibility({ visibilityProperty: true }) && !it.closest('.water-names, .menu-value') && it.getBoundingClientRect().width > 0,
            );
          const nameOf = (it: Element) => {
            const row = it.closest('label')?.querySelector('span')?.textContent ?? it.closest<HTMLElement>('.menu-row')?.dataset.id;
            return `${it.tagName} ${row ?? it.getAttribute('aria-label') ?? it.textContent}`;
          };
          const seen = new Set<string>();
          const queue = [nameOf(document.activeElement ?? document.body)];
          const find = (name: string) => all().find((it) => nameOf(it) === name);
          while (queue.length > 0) {
            const name = queue.shift();
            if (name === undefined || seen.has(name)) continue;
            seen.add(name);
            for (const code of ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']) {
              const from = find(name);
              if (from === undefined) break;
              from.focus();
              if (from instanceof HTMLInputElement && from.type === 'radio') {
                from.click();
                await new Promise(requestAnimationFrame);
              }
              // In the menu, they change the value or go to another level.
              if (from.matches('.start *') && ['ArrowLeft', 'ArrowRight'].includes(code)) continue;
              from.dispatchEvent(new KeyboardEvent('keydown', { key: code, code, bubbles: true, cancelable: true }));
              await new Promise(requestAnimationFrame);
              if (document.activeElement instanceof HTMLElement && document.activeElement !== document.body) queue.push(nameOf(document.activeElement));
            }
          }
          return all().map(nameOf).filter((name) => !seen.has(name));
        });
        expect(left.filter((name) => !except.includes(name)), screen).toEqual([]);
      };
      // Esc, B and the arrow to the left are the button to go back.
      const back = ['BUTTON  Back'];
      await check('start');
      for (const way of [['play', 'arcade'], ['play', 'arcade', 'sprint', 'sprint-light'], ['system', 'credits'], ['system', 'settings', 'image', 'theme'], ['system', 'settings', 'audio', 'sound']]) {
        await game.goTo(...way);
        await check(way.join(' '), back);
      }
      await game.openLine('evolution', 'levels');
      await expect(page.locator('.evolution-map')).toBeVisible();
      await check('levels');
      await page.getByRole('button', { name: 'Records', exact: true }).click();
      await check('records');
      await settle(page);
      await page.locator('.play').click();
      await expect(page.locator('.training-home .play')).toBeVisible();
      await check('training');
    });
  });
}

test('shows the buttons of the pad only to who uses it', async ({ page }) => {
  await plugPad(page);
  await new Game(page).open();
  // In the place of the keys, which never moves
  const line = page.locator('.menu-keys');
  const placeOf = () => line.evaluate((one) => JSON.stringify(one.getBoundingClientRect()));
  const before = await placeOf();
  await expect(line).toContainText('Enter');
  await pressPad(page, buttons.down);
  await expect(line).not.toContainText('Enter');
  await expect(line.locator('.pad-face')).toHaveText('A');
  await expect(page.locator('.pad-hints')).toBeHidden();
  expect(await placeOf()).toBe(before);
  await page.keyboard.press('ArrowDown');
  await expect(line).toContainText('Enter');
});

test('a direction held on the pad goes on', async ({ page }) => {
  await plugPad(page);
  await new Game(page).open();
  const marked = await page.evaluate(async () => {
    const seen: (string | undefined)[] = [];
    document.addEventListener('focusin', ({ target }) => target instanceof Element && seen.push(target.closest<HTMLElement>('.menu-row')?.dataset.id));
    window.pad.axes = [0, 1];
    while (seen.length < 5) await new Promise(requestAnimationFrame);
    window.pad.axes = [0, 0];
    return seen.slice(0, 5);
  });
  expect(marked).toEqual(['play', 'evolution', 'system', 'again', 'play']);
});

test('the mark shows with the pad also after the mouse', async ({ page }) => {
  await plugPad(page);
  await new Game(page).open();
  await line(page, 'system').click();
  await pressPad(page, buttons.down);
  await expectMark(page);
});

test.describe('in a low window', () => {
  test.use({ chosenTheme: 'mix', viewport: { width: 1280, height: 500 } });

  test('the mark is always on the screen', async ({ page }) => {
    await plugPad(page);
    const game = new Game(page);
    await game.open();
    await game.goTo('system', 'settings', 'audio', 'sound');
    for (const press of ['down', 'down', 'down', 'up'] as const) {
      await pressPad(page, buttons[press]);
      await expectMark(page);
      await expect(page.locator('.menu-row[data-marked]')).toBeInViewport({ ratio: 1 });
    }
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });
});

test.describe('with the pad on a phone', () => {
  test.use({ chosenTheme: 'mix', viewport: { width: 360, height: 740 } });

  test('the hints cover nothing, and the leave dialog has its own', async ({ page }) => {
    await plugPad(page);
    const game = new Game(page);
    await game.open();
    await game.openLine('evolution', 'levels');
    await settle(page);
    for (let i = 0; i < 14 && !(await page.getByRole('button', { name: 'Levels', exact: true }).evaluate((it) => it === document.activeElement)); i++) await pressPad(page, buttons.up);
    await expectMark(page);
    await pressPad(page, buttons.back);
    await settle(page);
    await pressPad(page, buttons.back);
    await game.goTo('again');
    await pressPad(page, buttons.choose);
    await game.question();
    await pressPad(page, buttons.leave);
    await expect(page.getByRole('dialog').locator('.pad-hints')).toBeVisible();
  });
});

test('says how to choose the file when the pad cannot open the window', async ({ page }) => {
  await plugPad(page);
  // The test runner counts as a person who clicks, and a pad does not.
  await page.addInitScript(() => Object.defineProperty(navigator, 'userActivation', { value: { isActive: false } }));
  const game = new Game(page);
  await game.open();
  await game.goTo('system', 'history', 'import');
  await pressPad(page, buttons.choose);
  await expect(page.locator('.start-report')).toContainText('press Enter or click');
});
