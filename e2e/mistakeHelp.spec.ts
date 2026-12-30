import type { Locator, Page } from '@playwright/test';
import type { SkillTag } from '../src/core/engine/question';
import type { Translator } from '../src/ui/i18n/translator';
import { expect, test } from './fixtures';
import { brokenTexts, freeAxeFromHeldClock, seriousProblems } from './inspect';
import { inLightTheme } from './lightTheme';
import { english, longTexts, portuguese } from './texts';

const operators: Record<string, string> = { '+': 'add', '−': 'subtract', '×': 'multiply', '÷': 'divide' };

interface Mistake {
  skill: SkillTag;
  question: string;
  right: number;
  typed: string;
}

const near: Mistake = { skill: 'mul_near_base_2d', question: '49 × 21', right: 1029, typed: '1050' };
const table: Mistake = { skill: 'mul_table_2_5', question: '4 × 7', right: 28, typed: '32' };
const timesTen: Mistake = { skill: 'mul_table_10_12', question: '7 × 10', right: 70, typed: '60' };
/** The longest lines of each kind. */
const longOnes: Mistake[] = [
  near,
  table,
  timesTen,
  { skill: 'div_exact_3d_1d', question: '735 ÷ 3', right: 245, typed: '235' },
  { skill: 'sub_borrow_3d', question: '612 − 597', right: 15, typed: '185' },
  { skill: 'chain_3step', question: '9 × 9 + 12 − 57', right: 36, typed: '81' },
  { skill: 'add_no_carry_3d', question: '421 + 356', right: 777, typed: '5' },
];

/** The help after a mistake alone, on a page that the build does not have. */
class Help {
  readonly box: Locator;
  readonly goOn: Locator;
  readonly steps: Locator;
  readonly rows: Locator;
  /** What a screen reader hears from the help, apart from the digits. */
  readonly said: Locator;
  readonly continued: (times: number) => Promise<void>;

  constructor(
    readonly page: Page,
    readonly texts: Translator = english,
  ) {
    this.box = page.locator('.mistake-help');
    this.goOn = this.button('help.continue');
    this.steps = page.locator('.mistake-steps');
    this.rows = this.steps.locator('li');
    this.said = this.box.locator('> [aria-live]').first();
    this.continued = (times) => expect(page.locator('.run')).toHaveAttribute('data-continued', String(times));
  }

  button(key: Parameters<Translator['text']>[0]): Locator {
    return this.page.getByRole('button', { name: this.texts.text(key), exact: true });
  }

  async wait(ms: number): Promise<void> {
    await this.page.clock.runFor(ms);
  }

  /** Opens the page with the question, still without the wrong answer. The time only passes with `wait`. */
  async open({ skill, question, right, typed }: Mistake): Promise<void> {
    const [left, sign = '', other, ...rest] = question.split(' ');
    const first = { kind: 'operation', operator: operators[sign], left: Number(left), right: Number(other) };
    const steps = [0, 2].map((i) => ({ operator: operators[rest[i] ?? ''], right: Number(rest[i + 1]) }));
    const search = new URLSearchParams({
      question: JSON.stringify({
        skillTag: skill,
        prompt: rest.length > 0 ? { kind: 'chain', first, steps } : first,
        answerSpec: { kind: 'exact_number', value: right },
      }),
      typed,
    });
    if (this.texts === longTexts) search.set('pseudo', '');
    const morning = new Date('2026-01-05T09:00:00Z').getTime();
    await this.page.clock.install({ time: morning });
    await this.page.goto(`e2e/mistakeHelp/?${search}`);
    await expect(this.page.locator('.run-question')).toBeVisible();
    await this.page.clock.pauseAt(morning + 3_600_000);
  }

  async miss(mistake: Mistake): Promise<void> {
    await this.open(mistake);
    await this.page.keyboard.press('Enter');
    await expect(this.goOn).toBeFocused();
    await this.wait(1000);
  }

  async openSteps(): Promise<void> {
    await this.button('help.steps').click();
    await expect(this.steps).toBeFocused();
    await this.wait(1000);
  }

  async give(answer: string): Promise<void> {
    await this.page.keyboard.type(answer);
    await this.page.keyboard.press('Enter');
  }
}

test('says what went wrong with that answer, and the start of the shortcut', async ({ page }) => {
  const help = new Help(page);
  await help.miss(near);
  await expect(help.box.locator('.mistake-words')).toHaveText('1,050 is 50 × 21. Still to do: take away 21.'.replace(' × ', '\u00a0×\u00a0'));
  await expect(help.box.locator('.mistake-lines .sr-only')).toHaveText('49 × 21 = 50 × 21 − 21');
  await page.keyboard.press('Enter');
  await help.continued(1);
  await expect(help.box).toHaveCount(0);
});

test('is not skipped by a second press right after the mistake, nor by a key held down', async ({ page }) => {
  const help = new Help(page);
  await help.open(near);
  await page.keyboard.press('Enter');
  await expect(help.goOn).toBeFocused();
  await page.keyboard.press('Enter');
  await help.wait(300);
  await page.keyboard.press('Enter');
  await help.continued(0);
  await help.wait(1000);
  // The second one down is a repeat of the first.
  await help.button('help.steps').press('Enter');
  await help.wait(1000);
  await help.give('1050');
  await page.keyboard.type('1029');
  await page.keyboard.down('Enter');
  await expect(help.goOn).toBeFocused();
  await help.wait(1000);
  await page.keyboard.down('Enter');
  await help.continued(0);
  await page.keyboard.up('Enter');
  await page.keyboard.press('Enter');
  await help.continued(1);
});

test('asks for each step with the keyboard, and is gentle with a wrong one', async ({ page }) => {
  const help = new Help(page);
  await help.miss(near);
  // Next to the button to go on.
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Enter');
  await expect(help.steps).toBeFocused();
  await help.wait(1000);
  await expect(help.steps.locator('.mistake-words')).toContainText('Start with');
  await expect(help.rows.nth(1)).toBeHidden();

  // Nothing typed is not an answer.
  await page.keyboard.press('Enter');
  await page.keyboard.type('1059');
  await page.keyboard.press('Backspace');
  await expect(help.rows.first().locator('.mistake-cells')).toHaveText('105');
  await page.keyboard.type('123');
  await expect(help.rows.first().locator('.mistake-cells')).toHaveText('1051');
  await page.keyboard.press('Enter');
  await expect(help.rows.first()).toContainText('50 × 21 = 1,050');
  await expect(help.rows.first()).toContainText(`${english.text('run.typed')} 1051`);

  await help.give('1029');
  await expect(help.rows.last()).toContainText('1,050 − 21 = 1,029');
  await expect(help.rows.last().locator('small')).toHaveCount(0);
  await expect(help.goOn).toBeFocused();
  // The second press of the last step must not hide the answer.
  await page.keyboard.press('Enter');
  await help.continued(0);
  await help.wait(1000);
  await page.keyboard.press('Enter');
  await help.continued(1);
});

test('shows the answer at any time', async ({ page }) => {
  const help = new Help(page);
  await help.miss(near);
  await help.openSteps();
  await page.keyboard.type('9');
  await help.button('help.answer').click();
  await expect(help.rows.first()).toContainText('50 × 21 = 1,050');
  await expect(help.rows.last()).toContainText('1,050 − 21 = 1,029');
  await expect(help.steps.locator('small')).toHaveCount(0);
  await help.wait(1000);
  await page.keyboard.press('Enter');
  await help.continued(1);
});

test('types after the button to see the answer had the focus, and Enter answers the step', async ({ page }) => {
  const help = new Help(page);
  await help.miss(near);
  await help.openSteps();
  await page.keyboard.press('Tab');
  await expect(help.button('help.answer')).toBeFocused();
  await help.give('1050');
  await expect(help.rows.last()).toHaveAttribute('data-state', 'now');
});

test('shows the neighbors of a fact, with no steps to type', async ({ page }) => {
  const help = new Help(page);
  await help.miss(table);
  await expect(help.button('help.steps')).toHaveCount(0);
  await help.button('help.neighbors').click();
  await expect(help.box.locator('.mistake-lines .sr-only')).toHaveText(['4 × 6 = 24', '4 × 7 = 28', '4 × 8 = 32']);
  await expect(help.goOn).toBeFocused();
  await help.wait(1000);
  await page.keyboard.press('Enter');
  await help.continued(1);
});

test('keeps the neighbors on the screen after a double press on their button', async ({ page }) => {
  const help = new Help(page);
  const neighbors = help.box.locator('.mistake-lines p');
  await help.miss(table);
  await help.button('help.neighbors').press('Enter');
  await expect(neighbors).toHaveCount(3);
  await help.wait(120);
  await page.keyboard.press('Enter');
  await help.continued(0);
  await help.wait(300);
  await page.keyboard.press('Enter');
  await help.continued(0);
  await expect(neighbors).toHaveCount(3);
  await help.wait(300);
  await page.keyboard.press('Enter');
  await help.continued(1);
});

test('takes a digit held down in a step as one press', async ({ page }) => {
  const help = new Help(page);
  await help.miss(near);
  await help.openSteps();
  // The second one down is a repeat of the first.
  for (let i = 0; i < 3; i++) await page.keyboard.down('1');
  await page.keyboard.up('1');
  await page.keyboard.type('0');
  await expect(help.rows.first().locator('.mistake-cells')).toHaveText('10');
});

test('loses no digit typed on the keyboard as soon as the steps open', async ({ page }) => {
  const help = new Help(page);
  await help.miss(near);
  await help.button('help.steps').press('Enter');
  await expect(help.steps).toBeFocused();
  await help.give('1050');
  await expect(help.rows.last()).toHaveAttribute('data-state', 'now');
});

test('gives the idea and only one button when there is nothing more to open', async ({ page }) => {
  const help = new Help(page);
  await help.miss(timesTen);
  await expect(help.box.locator('.mistake-words')).toHaveCount(2);
  await expect(help.box.getByRole('button')).toHaveCount(1);
});

for (const place of ['hint', 'steps'] as const) {
  test(`leaves the keys and the voice to the dialog over the ${place}`, async ({ page }) => {
    const help = new Help(page);
    await help.miss(near);
    if (place === 'steps') await help.openSteps();
    await expect(help.said).not.toBeEmpty();
    await page.keyboard.press('Escape');
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await expect(help.said).toBeEmpty();
    await page.keyboard.press('5');
    await help.wait(1000);
    // Staying is the first button.
    await page.keyboard.press('Enter');
    await expect(dialog).toBeHidden();
    await help.continued(0);
    // The browser gives the focus back before it says that the dialog closed. The voice only comes back after.
    await expect(help.said).not.toBeEmpty();
    if (place === 'steps') {
      await expect(help.rows.first().locator('.mistake-cells')).toHaveText('');
      await expect(help.steps).toBeFocused();
      await help.give('1050');
      await expect(help.rows.last()).toHaveAttribute('data-state', 'now');
    } else {
      await expect(help.goOn).toBeFocused();
      await page.keyboard.press('Enter');
      await help.continued(1);
    }
  });
}

test('says each thing once to a screen reader, after the mistake', async ({ page }) => {
  const help = new Help(page);
  await help.open(near);
  await page.keyboard.press('Enter');
  await expect(help.goOn).toBeFocused();
  // The screen says the mistake first, and the help does not say the answer again.
  await expect(page.getByRole('status')).toHaveText(english.text('run.saidMiss', { answer: 1029 }));
  await expect(help.said).toBeEmpty();
  await help.wait(200);
  await expect(help.said).toHaveText('1,050 is 50 × 21. Still to do: take away 21. 49 × 21 = 50 × 21 − 21 Good tool here: Rounding');

  await help.wait(1000);
  await help.openSteps();
  await expect(help.said).toHaveText(/^49 is 50 − 1\. .* Start with 5 × 21\. Step 1 of 2: 50 × 21$/);
  await page.keyboard.type('10');
  await expect(help.box.locator('> [aria-live]').last()).toHaveText('10');
  await expect(help.said).toHaveText(/Step 1 of 2: 50 × 21$/);
  await page.keyboard.type('50');
  await page.keyboard.press('Enter');
  await expect(help.said).toHaveText('Right. Step 2 of 2: 1,050 − 21');
  await help.give('1000');
  await expect(help.said).toHaveText('1,050 − 21 = 1,029. The answer is 1,029.');
});

test('in Portuguese, writes the numbers and the words of that language', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'languages', { value: ['pt-BR'] }));
  const help = new Help(page, portuguese);
  await help.miss(near);
  await expect(help.said).toHaveText('1.050 é 50 × 21. Faltou tirar 21. 49 × 21 = 50 × 21 − 21 Boa ferramenta aqui: Arredondar');
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 375, height: 667 }, hasTouch: true, isMobile: true });

  test('goes from the mistake to the next question by touch only', async ({ page }) => {
    const help = new Help(page);
    await help.open(near);
    await help.button('run.confirm').tap();
    await expect(help.box).toBeVisible();
    // The second tap of a double one.
    await help.goOn.tap();
    await help.continued(0);
    await help.wait(1000);
    await help.button('help.steps').tap();
    await expect(help.steps).toBeFocused();
    await help.wait(1000);
    for (const answer of ['1050', '1029']) {
      for (const digit of answer) await help.button(digit as never).tap();
      await help.button('run.confirm').tap();
    }
    await expect(help.rows.last()).toContainText('1,029');
    await help.goOn.tap();
    await help.continued(0);
    await help.wait(1000);
    await help.goOn.tap();
    await help.continued(1);
  });

  test('takes a double tap on the button of the steps, or of the neighbors, as one', async ({ page }) => {
    const help = new Help(page);
    const doubleTap = async (key: 'help.steps' | 'help.neighbors') => {
      const place = await help.button(key).boundingBox();
      if (place === null) throw new Error('The button is not on the screen');
      const [x, y] = [place.x + place.width - 8, place.y + place.height / 2];
      await page.touchscreen.tap(x, y);
      await expect(help.button(key)).toHaveCount(0);
      await help.wait(120);
      // Something is under the finger now, or this would test nothing.
      const under = await page.evaluate(([left = 0, top = 0]) => document.elementFromPoint(left, top)?.closest('button')?.textContent, [x, y]);
      await page.touchscreen.tap(x, y);
      return under;
    };
    await help.miss(near);
    expect(await doubleTap('help.steps')).toMatch(/^\d$/);
    const cells = help.rows.first().locator('.mistake-cells');
    await help.wait(300);
    await help.button('7' as never).tap();
    await help.wait(300);
    await help.button('1' as never).tap();
    await expect(cells).toHaveText('1');

    await help.miss(table);
    await doubleTap('help.neighbors');
    await help.continued(0);
    await expect(help.box.locator('.mistake-lines p')).toHaveCount(3);
  });
});

/** Where each of these is on the screen. */
function placesOf(page: Page, selector: string): Promise<number[][]> {
  return page.locator(selector).evaluateAll((all) =>
    all.map((one) => {
      const { left, top } = one.getBoundingClientRect();
      return [Math.round(left), Math.round(top)];
    }),
  );
}

test.describe('shows everything whole', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } });

  for (const viewport of [
    { width: 320, height: 568 },
    { width: 375, height: 667 },
    { width: 568, height: 320 },
    { width: 820, height: 1180 },
    { width: 1280, height: 800 },
  ]) {
    test.describe(`at ${viewport.width}x${viewport.height}`, () => {
      test.use({ viewport });

      test('and moves nothing: not the question when the hint comes, and not the steps while they are answered', async ({ page }) => {
        const help = new Help(page);
        await help.open(near);
        const before = await placesOf(page, '.run-question');
        await page.keyboard.press('Enter');
        await expect(help.goOn).toBeFocused();
        expect(await placesOf(page, '.run-question')).toEqual(before);
        await help.wait(1000);

        await help.openSteps();
        const parts = '.run-question, .mistake-words, .mistake-lines, .mistake-list li';
        const open = await placesOf(page, parts);
        await page.keyboard.type('9999');
        expect(await placesOf(page, parts)).toEqual(open);
        await page.keyboard.press('Enter');
        await expect(help.rows.last()).toBeVisible();
        expect(await placesOf(page, parts)).toEqual(open);
        await help.give('1029');
        await expect(help.goOn).toBeFocused();
        expect(await placesOf(page, parts)).toEqual(open);
        expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
      });

      for (const { name, texts, letters, isLight, chosenTheme = 'mix' } of [
        { name: 'in English', texts: english, letters: '100%' },
        { name: 'in Portuguese', texts: portuguese, letters: '100%' },
        { name: 'with texts 40% longer', texts: longTexts, letters: '100%' },
        { name: 'in Portuguese with letters twice as large', texts: portuguese, letters: '200%' },
        { name: 'in a light theme', texts: english, letters: '100%', isLight: true },
        { name: 'in Blue and in Portuguese', texts: portuguese, letters: '100%', chosenTheme: 'blue' },
        { name: 'in Blue with texts 40% longer', texts: longTexts, letters: '100%', chosenTheme: 'blue' },
      ]) {
        test.describe(name, () => {
          test.use({ locale: texts === portuguese ? 'pt-BR' : 'en-US', chosenTheme });
          for (const mistake of longOnes) {
            test(`after ${mistake.question} = ${mistake.typed}`, async ({ page }) => {
              const help = new Help(page, texts);
              if (isLight) await inLightTheme(page, () => help.open(mistake));
              else await help.open(mistake);
              await page.addStyleTag({ content: `:root { font-size: ${letters}; }` });
              await freeAxeFromHeldClock(page);
              await page.keyboard.press('Enter');
              await expect(help.goOn).toBeFocused();
              await help.wait(1000);
              const inspect = async (screen: string) => {
                expect.soft(await problemsOf(page), screen).toEqual([]);
                if (letters === '100%' && viewport.height > 600) expect.soft(await brokenTexts(page), screen).toEqual([]);
                if (texts === english && mistake === near) {
                  expect.soft((await seriousProblems(page)).problems, screen).toEqual([]);
                }
              };
              await inspect('hint');
              const more = help.box.locator('.mistake-actions button:not(.mistake-go-on)');
              if ((await more.count()) === 0) return;
              await more.click();
              if ((await help.steps.count()) === 0) return inspect('neighbors');
              const count = await help.rows.count();
              for (let i = 0; i < count; i++) {
                await page.keyboard.type('8888');
                await inspect(`step ${i + 1}`);
                await page.keyboard.press('Enter');
              }
              await expect(help.goOn).toBeFocused();
              await inspect('answer');
            });
          }
        });
      }
    });
  }
});

/**
 * What must hold even where the words have to scroll: the buttons whole on the screen, nothing cut at
 * the sides, the step to answer in view, and the answer above never covered.
 */
function problemsOf(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const problems: string[] = [];
    const body = document.querySelector('.mistake-body') as HTMLElement;
    const box = document.querySelector('.mistake-help') as HTMLElement;
    const stage = document.querySelector('.run-stage') as HTMLElement;
    if (body.scrollWidth > body.clientWidth) problems.push('the words scroll sideways');
    if (body.clientHeight < 24) problems.push(`only ${body.clientHeight}px for the words`);
    const { top, bottom } = box.getBoundingClientRect();
    if (bottom > innerHeight + 0.5) problems.push('the help leaves the screen');
    const answer = (stage.querySelector('.run-answer') as HTMLElement).getBoundingClientRect();
    if (answer.bottom > top + 0.5) problems.push('the help covers the answer');
    for (const button of box.querySelectorAll<HTMLElement>(':is(.mistake-actions, .mistake-keys) button')) {
      const place = button.getBoundingClientRect();
      if (place.top < top - 0.5 || place.bottom > innerHeight + 0.5 || button.scrollWidth > button.clientWidth) {
        problems.push(`the button "${button.textContent}" is cut`);
      }
    }
    const now = document.querySelector('.mistake-list [data-state="now"]')?.getBoundingClientRect();
    const view = body.getBoundingClientRect();
    if (now && (now.top < view.top - 1 || now.bottom > view.bottom + 1)) problems.push('the step to answer is out of view');
    return problems;
  });
}

test.describe('with forced colors', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce', forcedColors: 'active' } });

  test('still marks what changed, the buttons and the focus', async ({ page }) => {
    const help = new Help(page);
    await help.miss(near);
    const styleOf = (place: Locator, name: string) => place.evaluate((one, key) => getComputedStyle(one).getPropertyValue(key), name);
    expect(await styleOf(help.box.locator('b').first(), 'text-decoration-line')).toBe('underline');
    expect(await styleOf(help.goOn, 'border-top-style')).toBe('solid');
    expect(await styleOf(help.goOn, 'outline-style')).toBe('solid');
  });
});
