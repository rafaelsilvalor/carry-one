import type { Locator, Page } from '@playwright/test';
import type { Translator } from '../src/ui/i18n/translator';
import { expect } from './fixtures';
import { english } from './texts';

type Input = 'keyboard' | 'touch';

/** Plays the game as a person does: it reads the question on the screen and types an answer. */
export class Game {
  readonly run: Locator;
  readonly result: Locator;
  /** The one action of a screen. In the menu, the marked line. */
  readonly playButton: Locator;
  /** The lines of the menu on the screen. */
  readonly choices: Locator;
  /** The record, or the level, of the choice. */
  readonly record: Locator;
  readonly report: Locator;
  /** How the run compares with the record, on the result. */
  readonly standing: Locator;
  protected isClockHeld = false;

  constructor(
    readonly page: Page,
    readonly texts: Translator = english,
    protected readonly input: Input = 'keyboard',
  ) {
    this.run = page.locator('.run');
    this.result = page.locator('.result');
    this.playButton = page.locator('.play, .menu-row[data-marked] > .menu-mark');
    this.choices = page.locator('.menu-row');
    this.record = page.locator('.menu-row[data-marked] .menu-standing');
    this.report = page.locator('.start-report');
    this.standing = page.locator('.result-record');
  }

  /** The same game, read in another language. */
  in(texts: Translator): Game {
    const game = new Game(this.page, texts, this.input);
    game.isClockHeld = this.isClockHeld;
    return game;
  }

  /** For another way to play a page whose clock is already held. */
  assumeHeldClock(): this {
    this.isClockHeld = true;
    return this;
  }

  /** The time only passes with `wait`, so a feedback stays on the screen and a slow machine loses no points. */
  async openWithHeldClock(address = ''): Promise<void> {
    const morning = new Date('2026-01-05T09:00:00Z').getTime();
    await this.page.clock.install({ time: morning });
    await this.open(address);
    await this.page.clock.pauseAt(morning + 3_600_000);
    this.isClockHeld = true;
  }

  async open(address = ''): Promise<void> {
    await this.page.goto(address);
    await this.isReady();
  }

  async reload(): Promise<void> {
    await this.page.reload();
    await this.isReady();
  }

  /** The menu, with the record of the marked line already read. */
  async isReady(): Promise<void> {
    await expect(this.playButton).toBeFocused();
    if ((await this.record.count()) > 0) await expect(this.record).not.toBeEmpty();
  }

  async wait(ms: number): Promise<void> {
    await this.page.clock.runFor(ms);
  }

  /** Much time at once: each timer that is due goes off once, and the frames in between are not drawn. */
  async skip(ms: number): Promise<void> {
    await this.page.clock.fastForward(ms);
  }

  /** With the clock held, lets just enough time pass. */
  protected async until(place: Locator): Promise<void> {
    if (!this.isClockHeld) return expect(place).toBeAttached();
    // Not with `toPass`, whose own work took longer than the game in a test of a hundred questions.
    const end = Date.now() + 10_000;
    while ((await place.count()) !== 1 && Date.now() < end) await this.wait(100);
    await expect(place).toHaveCount(1);
  }

  /** A line of the level on the screen, by its id in the menu. */
  line(id: string): Locator {
    return this.page.locator(`.menu-row[data-id="${id}"] > .menu-mark`);
  }

  /** The line that plays a climb, a sprint or anything else with a file. */
  climb({ id }: { id: string }): Locator {
    return this.line(id);
  }

  async isMarked(id: string): Promise<void> {
    await expect(this.page.locator('.menu-row[data-marked]')).toHaveAttribute('data-id', id);
  }

  /** From anywhere in the menu, puts the mark on a line, by the ids on the way to it. */
  async goTo(...way: string[]): Promise<void> {
    // What comes after a result ignores an early press.
    if (this.isClockHeld) await this.wait(1000);
    const back = this.page.locator('.start [data-back]');
    while ((await back.count()) > 0) await this.pressOn(back);
    for (const [i, id] of way.entries()) {
      if (i < way.length - 1) await this.pressOn(this.line(id));
      else await this.line(id).focus();
    }
    await this.isMarked(way.at(-1) ?? '');
    // The lines come from the side.
    await this.page.evaluate(() => Promise.all(document.querySelector('.menu-level')?.getAnimations().map(({ finished }) => finished) ?? []));
    await this.settleTouch();
  }

  /** The same, and opens it. */
  async openLine(...way: string[]): Promise<void> {
    await this.goTo(...way);
    await this.pressOn(this.playButton);
  }

  private async pressOn(element: Locator): Promise<void> {
    await this.settleTouch();
    if (this.input === 'touch') await element.tap();
    else await element.press('Enter');
  }

  /** The browser takes two taps faster than this for a double one, and with the clock held the menu does too. */
  private async settleTouch(): Promise<void> {
    if (this.input === 'touch') await this.page.waitForTimeout(550);
  }

  /** Puts the mark on the climb of every area. */
  async chooseNextClimb(): Promise<void> {
    await this.goTo('play', 'arcade', 'climb', 'climb-all-areas');
  }

  button(key: Parameters<Translator['text']>[0]): Locator {
    return this.page.getByRole('button', { name: this.texts.text(key), exact: true });
  }

  /** Starts a run from the start or from the result. */
  async play(): Promise<void> {
    // The result ignores a press that comes too early.
    if (this.isClockHeld) await this.wait(1000);
    // Only a line that plays has a record.
    if ((await this.page.locator('.start').count()) > 0 && (await this.record.count()) === 0) await this.goTo('again');
    if (this.input === 'touch') await this.playButton.tap();
    else await this.page.keyboard.press('Enter');
    await this.question();
  }

  /** Waits for a question whose time is running. */
  async question(): Promise<string> {
    await this.until(this.page.locator('.run:not([data-moment])').getByRole('status').filter({ hasText: /./ }));
    return (await this.run.locator('.run-question .sr-only').textContent()) ?? '';
  }

  async type(answer: number): Promise<void> {
    if (this.input === 'keyboard') return this.page.keyboard.type(String(answer));
    for (const digit of String(answer)) await this.page.getByRole('button', { name: digit, exact: true }).tap();
  }

  /** Answers the question on the screen, and returns what the feedback celebrates or explains. */
  async answer(kind: 'right' | 'wrong'): Promise<string> {
    const right = solve(await this.question());
    await this.type(kind === 'right' ? right : right + 1);
    // Waits from before the answer, because a short feedback could be gone after it.
    const [moment] = await Promise.all([
      this.page.waitForFunction(() => document.querySelector<HTMLElement>('.run')?.dataset.moment),
      this.confirm(),
    ]);
    return (await moment.jsonValue()) ?? '';
  }

  protected async confirm(): Promise<void> {
    if (this.input === 'touch') await this.button('run.confirm').tap();
    else await this.page.keyboard.press('Enter');
  }

  /** The points that the feedback gives. */
  async gain(): Promise<number> {
    return numberIn(this.run.locator('.run-note .sr-only'));
  }

  async points(): Promise<number> {
    return numberIn(this.run.locator('.run-points .sr-only'));
  }

  /** Ends the run with its last mistakes, after some right answers. */
  async playUntilThirdMistake(hits: number, mistakes = 3): Promise<void> {
    for (let i = 0; i < hits; i++) await this.answer('right');
    for (let i = 0; i < mistakes; i++) await this.answer('wrong');
    await this.isEnded();
  }

  /** After the last feedback, with the run already saved. */
  async isEnded(): Promise<void> {
    await this.until(this.result);
    // The result only speaks a moment after it appears.
    if (this.isClockHeld) await this.wait(100);
    await expect(this.result.getByRole('status')).not.toBeEmpty();
  }

  /** The record on the start. */
  async recordTotal(): Promise<number> {
    if ((await this.record.count()) === 0) await this.goTo('again');
    return numberIn(this.record.locator('.sr-only').first());
  }

  /** The numbers of the sum on the result. */
  async sum(): Promise<{ points: number; bonus: number; total: number }> {
    const parts = this.result.locator('.sum dd .sr-only');
    await expect(parts).toHaveCount(3);
    return { points: await numberIn(parts.nth(0)), bonus: await numberIn(parts.nth(1)), total: await numberIn(parts.nth(2)) };
  }

  /** Leaves the run, with the keyboard. */
  async leave(): Promise<void> {
    await this.page.keyboard.press('Escape');
    await expect(this.page.getByRole('dialog')).toBeVisible();
    // After the ones to stay and to open the settings.
    await this.page.keyboard.press('Tab');
    await this.page.keyboard.press('Tab');
    await this.page.keyboard.press('Enter');
    await expect(this.result).toBeVisible();
  }

  async goToStart(): Promise<void> {
    if (this.isClockHeld) await this.wait(1000);
    await this.button('result.toStart').click();
    await this.isReady();
    // The start that comes after a result ignores an early press too.
    if (this.isClockHeld) await this.wait(1000);
  }

  async openEvolution(): Promise<void> {
    await this.openLine('evolution', 'levels');
    const map = this.page.locator('.evolution-map');
    await this.until(map);
    await expect(map).toBeVisible();
    // The new screen ignores a press that comes too early.
    if (this.isClockHeld) await this.wait(1000);
  }

  /** `image`, `audio` or `language`. */
  async openSettings(group: string): Promise<void> {
    if ((await this.page.locator('.start').count()) === 0) return;
    await this.openLine('system', 'settings', group);
    await expect(this.page.locator('.start[data-values]')).toBeVisible();
  }

  /** A setting on the screen: a slider with its value in words, or a switch. */
  setting(key: Parameters<Translator['text']>[0]): Locator {
    const name = this.texts.text(key);
    return this.page.getByRole('slider', { name, exact: true }).or(this.page.getByRole('switch', { name, exact: true }));
  }

  /** Goes to the side until the value is the wanted one. */
  async set(key: Parameters<Translator['text']>[0], value: string | boolean): Promise<void> {
    const setting = this.setting(key);
    if (typeof value === 'boolean') {
      await setting.press(value ? 'ArrowLeft' : 'ArrowRight');
      return expect(setting).toBeChecked({ checked: value });
    }
    for (let i = 0; i < 20 && (await setting.getAttribute('aria-valuetext')) !== value; i++) await setting.press('ArrowRight');
    await expect(setting).toHaveAttribute('aria-valuetext', value);
  }

  /** What a setting offers, from the value in use and once around. */
  async offers(key: Parameters<Translator['text']>[0]): Promise<string[]> {
    const setting = this.setting(key);
    const count = Number(await setting.getAttribute('aria-valuemax')) + 1;
    const seen: string[] = [];
    for (let i = 0; i < count; i++) {
      const value = (await setting.getAttribute('aria-valuetext')) ?? '';
      seen.push(value);
      await setting.press('ArrowRight');
      await expect(setting).not.toHaveAttribute('aria-valuetext', value);
    }
    return seen;
  }

  async import(file: string | { name: string; mimeType: string; buffer: Buffer }): Promise<void> {
    await this.goTo('system', 'history', 'import');
    const chooser = this.page.waitForEvent('filechooser');
    await this.playButton.click();
    await (await chooser).setFiles(file);
    await this.waitForReport();
  }

  async export(): Promise<void> {
    await this.openLine('system', 'history', 'export');
    await this.waitForReport();
  }

  /**
   * Before the work, the start says what it is doing for a moment. The end of it comes later on a slow computer,
   * and a screen opened before that shows the history without the file.
   */
  private async waitForReport(): Promise<void> {
    const working = [this.texts.text('history.importing'), this.texts.text('history.exporting')];
    await expect(this.report).not.toBeEmpty();
    if (this.isClockHeld) await this.wait(200);
    await expect.poll(async () => working.includes((await this.report.textContent()) ?? '')).toBe(false);
  }
}

/** The answer comes from what is written, never from the seed. */
function solve(question: string): number {
  // A product or a division only comes first, so the signs can be followed from the left.
  if (!/^\d+( [×÷] \d+)?( [+−] \d+)*$/.test(question)) throw new Error(`Cannot read the question "${question}"`);
  const [first, ...steps] = question.split(/ (?=[×÷+−])/);
  return steps.reduce((total, step) => {
    const right = Number(step.slice(2));
    if (step.startsWith('×')) return total * right;
    if (step.startsWith('÷')) return total / right;
    return step.startsWith('+') ? total + right : total - right;
  }, Number(first));
}

async function numberIn(place: Locator): Promise<number> {
  const digits = (await place.textContent())?.replace(/\D/g, '');
  if (!digits) throw new Error('There is no number here');
  return Number(digits);
}
