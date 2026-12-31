import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { Game } from './game';

/** Three ways to say the same. The pad is a made-up one, in the standard layout. */
const ways = ['arrows', 'WASD', 'gamepad'] as const;
type Way = (typeof ways)[number];
type Press = 'up' | 'down' | 'left' | 'right' | 'choose' | 'back';

const keys: Record<Exclude<Way, 'gamepad'>, Record<Press, string>> = {
  arrows: { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight', choose: 'Enter', back: 'Escape' },
  WASD: { up: 'w', down: 's', left: 'a', right: 'd', choose: 'Enter', back: 'Escape' },
};
const buttons: Record<Press, number> = { choose: 0, back: 1, up: 12, down: 13, left: 14, right: 15 };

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

const row = (page: Page, name: string) => page.getByRole('radio', { name, exact: true });
/** After this, a press on a new screen is no longer taken for one meant for the last. */
const settle = (page: Page) => page.waitForTimeout(700);

/** What a person sees to know where they are. */
async function expectMark(page: Page): Promise<void> {
  const seen = await page.evaluate(() => {
    const element = document.activeElement;
    const box = element?.closest('label')?.getBoundingClientRect() ?? element?.getBoundingClientRect();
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
          // Its label changes with it.
          const language = page.locator('.start-options select').first();
          const until = async (name: string, by: Press) => {
            for (let i = 0; i < 20 && !(await page.getByRole('button', { name, exact: true }).evaluate((it) => it === document.activeElement)); i++) await press(by);
            await expect(page.getByRole('button', { name, exact: true })).toBeFocused();
          };

          // The settings and the credits
          if (theme === 'blue') {
            while (!(await row(page, 'Settings').isChecked())) await press('down');
            await press('choose');
            await expect(language).toBeFocused();
          } else {
            while (!(await language.evaluate((it) => it === document.activeElement))) await press('down');
          }
          await expectMark(page);
          await press('left', 'right');
          await expect(language).toHaveValue('pt-BR');
          await press('left');
          await expect(language).toHaveValue('en');
          await until('Credits', 'down');
          await press('choose');
          await expect(page.locator('.credits')).toBeVisible();
          await settle(page);
          await press('back');
          await expect(page.locator('.start')).toBeVisible();
          await settle(page);

          // The progress
          if (theme === 'blue') while (!(await row(page, 'Progress').isChecked())) await press('up');
          else await until('Progress', 'right');
          await press('choose');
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
          await press('up');
          while (!(await row(page, 'Training').isChecked())) await press('down');
          await press('choose');
          await expect(page.locator('.training-home .play')).toBeFocused();
          await settle(page);
          await press('right');
          await expectMark(page);
          await press('back');
          await expect(page.locator('.start')).toBeVisible();
          await settle(page);

          // A run, the dialog and the result
          while (!(await row(page, 'Add and subtract').isChecked())) await press('up');
          await press('choose');
          await game.question();
          await press('back');
          await expect(page.getByRole('dialog')).toBeVisible();
          await press('back');
          await expect(page.getByRole('dialog')).toBeHidden();
          await press('back', 'right');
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
            [...document.querySelectorAll<HTMLElement>('main :is(button, input, select, a[href])')].filter(
              (it) => it.checkVisibility({ visibilityProperty: true }) && !it.closest('.water-names') && it.getBoundingClientRect().width > 0,
            );
          const nameOf = (it: Element) => {
            const row = it.closest('label')?.querySelector('span')?.textContent;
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
              if (find(name) === undefined) {
                // The difficulties are only there with the Sprint chosen.
                document.querySelector<HTMLElement>('[aria-labelledby$="-sprint-name"]')?.click();
                await new Promise(requestAnimationFrame);
              }
              const from = find(name);
              if (from === undefined) break;
              from.focus();
              if (from instanceof HTMLInputElement && from.type === 'radio') {
                from.click();
                await new Promise(requestAnimationFrame);
              }
              // They only change the value, and another theme or language is another screen.
              if (from instanceof HTMLSelectElement && ['ArrowLeft', 'ArrowRight'].includes(code)) continue;
              from.dispatchEvent(new KeyboardEvent('keydown', { key: code, code, bubbles: true, cancelable: true }));
              await new Promise(requestAnimationFrame);
              if (document.activeElement instanceof HTMLElement && document.activeElement !== document.body) queue.push(nameOf(document.activeElement));
            }
          }
          return all().map(nameOf).filter((name) => !seen.has(name));
        });
        expect(left.filter((name) => !except.includes(name)), screen).toEqual([]);
      };
      await check('start');
      if (theme === 'blue' && size.width > 800) {
        await row(page, 'Settings').check();
        await page.keyboard.press('Enter');
        // Enter on a row of the menu is this button.
        await check('settings', ['BUTTON Play', 'BUTTON Open']);
        await page.keyboard.press('Escape');
      }
      await page.evaluate(() => scrollTo(0, 0));
      if (theme === 'blue' && size.width > 800) {
        await row(page, 'Progress').check();
        await game.playButton.click();
      } else await page.getByRole('button', { name: 'Progress', exact: true }).click();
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
  const hints = page.locator('.pad-hints');
  await expect(hints).toBeHidden();
  await pressPad(page, buttons.down);
  await expect(hints).toBeVisible();
  await page.keyboard.press('ArrowDown');
  await expect(hints).toBeHidden();
});

test('a direction held on the pad goes on', async ({ page }) => {
  await plugPad(page);
  await new Game(page).open();
  await page.evaluate(() => (window.pad.axes = [0, 1]));
  await expect(page.getByRole('button', { name: 'Import history', exact: true })).toBeFocused();
  await page.evaluate(() => (window.pad.axes = [0, 0]));
});

test('the mark shows with the pad also after the mouse', async ({ page }) => {
  await plugPad(page);
  await new Game(page).open();
  await page.getByRole('button', { name: 'Sound', exact: true }).click();
  await pressPad(page, buttons.down);
  await expectMark(page);
});

test.describe('in a low window', () => {
  test.use({ chosenTheme: 'mix', viewport: { width: 1280, height: 500 } });

  test('down from the action goes on, and does not choose what is behind it', async ({ page }) => {
    await new Game(page).open();
    const before = await page.locator('.choice :checked').getAttribute('value');
    await page.keyboard.press('ArrowDown');
    await expect(page.locator('.start-options select').first()).toBeFocused();
    await expect(page.locator('.choice :checked')).toHaveValue(before ?? '');
    for (let i = 0; i < 12; i++) await page.keyboard.press('ArrowUp');
    await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
  });
});

test.describe('with the pad on a phone', () => {
  test.use({ chosenTheme: 'mix', viewport: { width: 360, height: 740 } });

  test('the hints cover nothing, and the leave dialog has its own', async ({ page }) => {
    await plugPad(page);
    const game = new Game(page);
    await game.open();
    await page.getByRole('button', { name: 'Progress', exact: true }).click();
    await settle(page);
    for (let i = 0; i < 14 && !(await page.getByRole('button', { name: 'Levels', exact: true }).evaluate((it) => it === document.activeElement)); i++) await pressPad(page, buttons.up);
    await expectMark(page);
    await pressPad(page, buttons.back);
    await settle(page);
    await pressPad(page, buttons.choose);
    await game.question();
    await pressPad(page, buttons.back);
    await expect(page.getByRole('dialog').locator('.pad-hints')).toBeVisible();
  });
});

test('says how to choose the file when the pad cannot open the window', async ({ page }) => {
  await plugPad(page);
  // The test runner counts as a person who clicks, and a pad does not.
  await page.addInitScript(() => Object.defineProperty(navigator, 'userActivation', { value: { isActive: false } }));
  await new Game(page).open();
  await page.getByRole('button', { name: 'Import history', exact: true }).evaluate((it) => it.focus());
  await pressPad(page, buttons.choose);
  await expect(page.locator('.start-report')).toContainText('press Enter or click');
});
