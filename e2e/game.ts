import type { Locator, Page } from '@playwright/test';
import type { Translator } from '../src/ui/i18n/translator';
import { expect } from './fixtures';
import { english } from './texts';

type Input = 'keyboard' | 'touch';

/** Plays the game as a person does: it reads the question on the screen and types an answer. */
export class Game {
  readonly run: Locator;
  readonly result: Locator;
  /** The one action of the start and of the result. */
  readonly playButton: Locator;
  /** The rows to choose from on the start. */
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
    this.playButton = page.locator('.play');
    this.choices = page.locator('.choice');
    this.record = this.choices.filter({ has: page.locator(':checked') }).locator('.choice-standing');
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

  /** The start, with the record already read. */
  async isReady(): Promise<void> {
    await expect(this.playButton).toBeFocused();
    await expect(this.record).not.toBeEmpty();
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

  /** The radio button of a climb, by the name in its file. */
  climb({ name }: { name: { en: string; 'pt-BR': string } }): Locator {
    const inLanguage = this.texts.locale === 'pt-BR' ? name['pt-BR'] : name.en;
    return this.page.getByRole('radio', { name: inLanguage, exact: true });
  }

  /** Chooses the next climb from the action, as the person can: one tap, or two keys and back. */
  async chooseNextClimb(): Promise<void> {
    if (this.input === 'touch') {
      await this.choices.filter({ has: this.page.locator(':checked') }).locator('+ .choice').tap();
      return;
    }
    await this.playButton.focus();
    await this.page.keyboard.press('Shift+Tab');
    await this.page.keyboard.press('ArrowDown');
  }

  button(key: Parameters<Translator['text']>[0]): Locator {
    return this.page.getByRole('button', { name: this.texts.text(key), exact: true });
  }

  /** Starts a run from the start or from the result. */
  async play(): Promise<void> {
    // The result ignores a press that comes too early.
    if (this.isClockHeld) await this.wait(1000);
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
      this.input === 'touch' ? this.button('run.confirm').tap() : this.page.keyboard.press('Enter'),
    ]);
    return (await moment.jsonValue()) ?? '';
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
    // The first button is the one to stay.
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

  /** A row of the menu in a theme with water, and in the others a button beside the action. */
  async openEvolution(): Promise<void> {
    if (await this.page.locator('.start .menu-bar').isVisible()) {
      await this.page.getByRole('radio', { name: this.texts.text('evolution.title'), exact: true }).check();
      await this.playButton.click();
    } else await this.button('evolution.title').click();
    const map = this.page.locator('.evolution-map');
    await this.until(map);
    await expect(map).toBeVisible();
    // The new screen ignores a press that comes too early.
    if (this.isClockHeld) await this.wait(1000);
  }

  /** In the menu of a theme with water, the options are the scene of the last row. */
  async openSettings(): Promise<void> {
    if ((await this.page.locator('.start .menu-scene').count()) > 0) await this.choices.last().click();
  }

  async import(file: string | { name: string; mimeType: string; buffer: Buffer }): Promise<void> {
    await this.openSettings();
    const chooser = this.page.waitForEvent('filechooser');
    await this.button('history.import').click();
    await (await chooser).setFiles(file);
    await this.waitForReport();
  }

  async export(): Promise<void> {
    await this.openSettings();
    await this.button('history.export').click();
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
