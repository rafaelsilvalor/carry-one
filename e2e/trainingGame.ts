import type { Locator, Page } from '@playwright/test';
import trainingFile from '../scenarios/training.json' with { type: 'json' };
import type { SkillTag } from '../src/core/engine/question';
import { answerTraining, startTraining, type Training } from '../src/core/engine/training';
import { startOfTrack, type TrainingProgress } from '../src/core/engine/trainingProgress';
import { writeFile } from '../src/storage/historyFile';
import { trainingEntry } from '../src/storage/training';
import { loadTraining } from '../src/ui/training/trainingView';
import { expect } from './fixtures';
import { Game } from './game';
import { pickText, type Translator } from '../src/ui/i18n/translator';

const loaded = loadTraining([trainingFile]);
if (loaded === undefined) throw new Error('The Training did not load');
export const scenario = loaded;

export function numberOf(level: SkillTag): number {
  return scenario.track.findIndex(({ skill }) => skill === level) + 1;
}

/** The Training inside the game, from the start screen on. */
export class TrainingGame extends Game {
  readonly home: Locator = this.page.locator('.training-home');
  readonly end: Locator = this.page.locator('.training-end');
  readonly heading: Locator = this.page.getByRole('heading', { level: 1 });

  /** Its row on the start. */
  get entry(): Locator {
    return this.page.getByRole('radio', { name: pickText(scenario.name, this.texts.locale), exact: true });
  }

  /** The same game in another tab, on the same device and under the same clock. */
  async openTab(): Promise<TrainingGame> {
    const tab = new TrainingGame(await this.page.context().newPage(), this.texts, this.input);
    tab.isClockHeld = this.isClockHeld;
    await tab.open();
    return tab;
  }

  async goToTraining(): Promise<void> {
    if (this.isClockHeld) await this.wait(1000);
    if (this.input === 'touch') {
      await this.entry.tap();
      await this.playButton.tap();
    } else {
      await this.entry.check();
      // Checking the one already chosen would leave the focus where it was.
      await this.entry.focus();
      await this.page.keyboard.press('Enter');
    }
    await expect(this.home).toBeVisible();
    await expect(this.playButton).toBeFocused();
  }

  /** Presses a button once the screen no longer ignores it. */
  async press(key: Parameters<Translator['text']>[0], values: Parameters<Translator['text']>[1] = {}): Promise<void> {
    if (this.isClockHeld) await this.wait(1000);
    const button = this.page.getByRole('button', { name: this.texts.text(key, values), exact: true });
    if (this.input === 'touch') await button.tap();
    else await button.press('Enter');
  }

  /** From the first screen of the Training to a question. */
  async train(key: 'training.start' | 'training.withoutTest' | 'training.again' = 'training.start'): Promise<void> {
    await this.press(key);
    await this.question();
    // For a moment, the keys ignore a tap: it could be the second one on the button to start.
    if (this.isClockHeld) await this.wait(1000);
  }

  /** Goes on after a mistake, which waits for the person. */
  async goOn(): Promise<void> {
    if (this.isClockHeld) await this.wait(1000);
    const button = this.button('help.continue');
    if (this.input === 'touch') await button.tap();
    else await this.page.keyboard.press('Enter');
  }

  /** Answers, and leaves the feedback behind. */
  async give(kind: 'right' | 'wrong'): Promise<string> {
    const moment = await this.answer(kind);
    if (moment === 'miss') await this.goOn();
    return moment;
  }

  async giveMany(count: number, kind: 'right' | 'wrong' = 'right'): Promise<void> {
    for (let i = 0; i < count; i++) await this.give(kind);
  }

  /** Answers one way until the level in the corner is this one. */
  async giveUntilLevel(level: number, kind: 'right' | 'wrong'): Promise<void> {
    const corner = this.run.locator('.run-level');
    for (let i = 0; i < 80; i++) {
      await this.question();
      if ((await corner.locator('.sr-only').textContent()) === this.texts.text('training.level', { level })) return;
      await this.give(kind);
    }
    throw new Error(`Never got to level ${level}`);
  }

  /** The end, with everything stored. */
  override async isEnded(): Promise<void> {
    await this.until(this.end);
    if (this.isClockHeld) await this.wait(100);
    await expect(this.end.getByRole('status')).not.toBeEmpty();
  }

  override async leave(): Promise<void> {
    await this.page.keyboard.press('Escape');
    await expect(this.page.getByRole('dialog')).toBeVisible();
    await this.page.keyboard.press('Tab');
    await this.page.keyboard.press('Enter');
    await this.isEnded();
  }

  /** A whole Climb from the start: a few right answers and the three mistakes that end it. */
  async climbRun(): Promise<void> {
    await this.play();
    // For a moment, the keys ignore a tap: it could be the second one on the button to start.
    if (this.isClockHeld) await this.wait(1000);
    for (let i = 0; i < 4; i++) await this.answer('right');
    for (let i = 0; i < 3; i++) await this.answer('wrong');
    await this.until(this.result);
    await super.isEnded();
  }

  /** A file of the history, as a device where the person got here would export it. */
  async importRun(run: Training, day = '2026-01-05T09:00:00Z'): Promise<void> {
    const entry = trainingEntry(run, new Date(day).getTime());
    if (entry === null) throw new Error('A run without answers is not stored');
    const buffer = Buffer.from(writeFile({ runs: [], sprints: [], training: [entry] }));
    await this.import({ name: 'history.carryone.json', mimeType: 'application/json', buffer });
    await expect(this.report).toContainText(this.texts.text('history.added', { count: 1 }));
  }
}

/** 5 January 2026, when the clock of the tests starts. */
export const today = Date.UTC(2026, 0, 5) / 86_400_000;

/** A run that starts at a level and gives `count` right answers there, in one second each. */
export function runAt(level: SkillTag, count: number, more: Partial<TrainingProgress> = {}): Training {
  const progress = { ...startOfTrack(scenario), level, ...more };
  let run: Training = startTraining(scenario, { seed: `at-${level}`, today, progress });
  while (run.answers.length < count && run.state === 'playing') {
    const typed = String(run.question.answerSpec.value);
    run = answerTraining(run, { typed, latencyMs: 1000, firstKeyMs: 500, inputSource: 'physical_keyboard', elapsedMs: 0 });
  }
  return run;
}

interface Stored {
  kind: string;
  endedAt?: number;
  day?: number;
  answers?: { attempt: { latencyMs: number } }[];
  result?: { outcome: string };
  targetTime?: number;
}

/** What is really in the database, the Training only. */
export function storedTraining(page: Page): Promise<Stored[]> {
  return page.evaluate(
    () =>
      new Promise<Stored[]>((resolve, reject) => {
        const opening = indexedDB.open('carry-one');
        opening.onerror = () => reject(new Error('The database did not open'));
        opening.onsuccess = () => {
          const request = opening.result.transaction('training').objectStore('training').getAll();
          request.onsuccess = () => {
            opening.result.close();
            resolve(request.result as Stored[]);
          };
        };
      }),
  );
}

/** Nothing fits from the start, until `freeSpace` is called on the page. */
export async function fillStorage(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const { put, add } = IDBObjectStore.prototype;
    const full = () => {
      throw new DOMException('', 'QuotaExceededError');
    };
    const fill = () => Object.assign(IDBObjectStore.prototype, { put: full, add: full });
    Object.assign(window, { fillSpace: fill, freeSpace: () => Object.assign(IDBObjectStore.prototype, { put, add }) });
    fill();
  });
}

export function freeSpace(page: Page): Promise<void> {
  return page.evaluate(() => void (window as unknown as { freeSpace(): void }).freeSpace());
}

/** Keeps the game waiting for the database, as another tab in the middle of a long import does. */
export async function holdStorage(page: Page): Promise<() => Promise<void>> {
  await page.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        let isHeld = true;
        Object.assign(window, { releaseStorage: () => (isHeld = false) });
        const opening = indexedDB.open('carry-one');
        opening.onerror = () => reject(new Error('The database did not open'));
        opening.onsuccess = () => {
          const database = opening.result;
          const transaction = database.transaction(['runs', 'training'], 'readwrite');
          transaction.oncomplete = () => database.close();
          // A transaction stays open while it has something to do.
          const goOn = () => {
            resolve();
            if (isHeld) transaction.objectStore('runs').count().onsuccess = goOn;
          };
          transaction.objectStore('runs').count().onsuccess = goOn;
        };
      }),
  );
  return () => page.evaluate(() => (window as unknown as { releaseStorage(): void }).releaseStorage());
}
