import { IDBFactory, IDBObjectStore } from 'fake-indexeddb';
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import climbAddSub from '../scenarios/climb-add-sub.json';
import type { EndedClimb } from '../src/core/engine/climb';
import { leaveTraining } from '../src/core/engine/training';
import { startOfTrack } from '../src/core/engine/trainingProgress';
import { exportRuns } from '../src/storage/runs';
import { saveEntry } from '../src/storage/saveEntry';
import { trainingEntry } from '../src/storage/training';
import { keepRun } from '../src/ui/result/keepRun';
import { heldEntries, hold, release } from '../src/ui/result/unsaved';
import { exportHistory } from '../src/ui/start/history';
import { keepOffer, keepPlacement, keepTraining, loadProgress } from '../src/ui/training/keepTraining';
import { play } from './climbs';
import { load } from './scenarios';
import { ended, give, giveMany, scenario, start, track } from './trainings';

const nobody = startOfTrack(scenario);
const session = (seed: string, answers: number) => giveMany(start(nobody, { seed }), answers);
const persist = vi.fn<() => Promise<boolean>>();

beforeEach(() => {
  vi.stubGlobal('indexedDB', new IDBFactory());
  vi.stubGlobal('navigator', { storage: { persist } });
  persist.mockReset().mockResolvedValue(false);
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

/** Everything can be read, but nothing fits. */
function fillStorage() {
  const full = () => {
    throw new DOMException('', 'QuotaExceededError');
  };
  const spies = (['add', 'put'] as const).map((name) => vi.spyOn(IDBObjectStore.prototype, name).mockImplementation(full));
  return { mockRestore: () => spies.forEach((spy) => spy.mockRestore()) };
}

async function storedAnswers(): Promise<number[]> {
  const { training = [] } = JSON.parse((await exportRuns(new Date())).text) as { training?: { answers: unknown[] }[] };
  return training.map(({ answers }) => answers.length);
}

function entry(seed: string, answers: number) {
  const made = trainingEntry(session(seed, answers), 1);
  if (made === null) throw new Error('No answers');
  return made;
}

/** Played to the end of its time. */
const whole = (seed: string, answers: number) => ended(give(session(seed, answers - 1), true, { elapsedMs: scenario.durationMs }));

it('asks the browser to keep the data at the end of the first whole run, and not again at the next one', async () => {
  const first = await keepTraining(whole('one', 3));
  expect(first.failure).toBeNull();
  expect(await first.mayLose).toBe(true);
  expect(await (await keepTraining(whole('two', 3))).mayLose).toBe(false);
  expect(persist).toHaveBeenCalledTimes(1);
});

it('asks at the end of a run that was saved after each answer, and never over a question', async () => {
  await keepTraining(session('one', 1), { isOver: false });
  await keepTraining(session('one', 2), { isOver: false });
  // Under the last feedback, the run has already ended.
  expect(await (await keepTraining(whole('one', 3), { isOver: false })).mayLose).toBe(false);
  expect(persist).not.toHaveBeenCalled();
  expect(await (await keepTraining(whole('one', 3))).mayLose).toBe(true);
  expect(persist).toHaveBeenCalledTimes(1);
});

it('asks at the end of the next run when the page closed in the middle of the first Training', async () => {
  await keepTraining(session('one', 3), { isOver: false });
  expect(await (await keepTraining(whole('two', 3))).mayLose).toBe(true);
});

it('knows whether the placement test was ever done, and not only that the Training has started', async () => {
  expect(await loadProgress(scenario)).toMatchObject({ hasStarted: false, hasTested: false });
  await keepTraining(session('one', 3));
  expect(await loadProgress(scenario)).toMatchObject({ hasStarted: true, hasTested: false });
});

it('says why it failed, and trying again saves it at the time when it ended', async () => {
  vi.useFakeTimers({ toFake: ['Date'], now: 5000 });
  const working = indexedDB;
  vi.stubGlobal('indexedDB', undefined);
  const kept = await keepTraining(session('one', 3));
  expect(kept.failure).toBe('blocked');
  vi.stubGlobal('indexedDB', working);
  vi.setSystemTime(90_000);
  expect((await kept.retry()).failure).toBeNull();
  vi.useRealTimers();
  expect((await exportRuns(new Date())).text).toContain('"endedAt":5000');
});

it('takes what failed before into the next progress, with the offer', async () => {
  const working = indexedDB;
  vi.stubGlobal('indexedDB', undefined);
  const run = session('one', 25);
  const [level] = track;
  if (level === undefined) throw new Error('No track');
  await keepTraining(run);
  await keepOffer(run, { level, targetTime: 2700 });
  vi.stubGlobal('indexedDB', working);
  const { progress } = await loadProgress(scenario);
  expect(progress).toEqual({ ...run.progress, targetTimes: { [level]: 2700 } });
});

it('is still a failure while the run of an accepted offer is not saved, and trying again takes both', async () => {
  const run = whole('one', 25);
  const [level] = track;
  if (level === undefined) throw new Error('No track');
  const full = fillStorage();
  await keepTraining(run);
  full.mockRestore();
  // The offer is small, and still fits.
  const { add } = IDBObjectStore.prototype;
  const large = vi.spyOn(IDBObjectStore.prototype, 'add').mockImplementation(function (this: IDBObjectStore, value: object, key) {
    if ('answers' in value) throw new DOMException('', 'QuotaExceededError');
    return add.call(this, value, key);
  });
  const kept = await keepOffer(run, { level, targetTime: 2700 });
  expect(kept.failure).toBe('full');
  expect(await kept.mayLose).toBe(true);
  expect(heldEntries()).toHaveLength(1);
  large.mockRestore();
  const again = await kept.retry();
  expect(again.failure).toBeNull();
  expect(persist).toHaveBeenCalledTimes(1);
  expect(heldEntries()).toEqual([]);
  const { training } = JSON.parse((await exportRuns(new Date())).text) as { training: { kind: string }[] };
  expect(training.map(({ kind }) => kind).toSorted()).toEqual(['offer', 'training']);
});

it('counts as whole when the person leaves an open question after the time', async () => {
  const answered = session('one', 3);
  await keepTraining(answered, { isOver: false });
  const left = leaveTraining(answered, scenario.durationMs);
  const kept = await keepTraining(left);
  expect(kept.failure).toBeNull();
  expect(await kept.mayLose).toBe(true);
  // The part from before the end changes nothing, even when it comes late.
  expect((await keepTraining(answered, { isOver: false })).failure).toBeNull();
  const { training } = JSON.parse((await exportRuns(new Date())).text) as { training: { result: object }[] };
  expect(training).toMatchObject([{ result: { outcome: 'time' } }]);
  expect(await (await keepTraining(whole('two', 3))).mayLose).toBe(false);
});

it('holds the end of a run over the same answers from before it', () => {
  const [middle, end] = [session('one', 3), leaveTraining(session('one', 3), scenario.durationMs)].map((run) => trainingEntry(run, 1));
  if (!middle || !end) throw new Error('No answers');
  hold(end);
  hold(middle);
  release(middle);
  expect(heldEntries()).toEqual([end]);
  release(end);
  expect(heldEntries()).toEqual([]);
});

it('is saved together with the next Climb', async () => {
  const working = indexedDB;
  vi.stubGlobal('indexedDB', undefined);
  await keepTraining(session('one', 3));
  vi.stubGlobal('indexedDB', working);
  const climb = play(load([climbAddSub]), 'ana', () => false) as EndedClimb;
  await keepRun(climb, 200)?.kept;
  const stored = JSON.parse((await exportRuns(new Date())).text) as { runs: unknown[]; training: unknown[] };
  expect(stored.runs).toEqual([expect.objectContaining({ day: 200 })]);
  expect(stored.training).toHaveLength(1);
});

it('keeps a placement test, which can then be exported without any other run', async () => {
  const { version, fingerprint } = scenario;
  const answers = session('test', 5).answers.map(({ question, attempt }) => ({ question, attempt }));
  const origin = { scenario: { id: scenario.id, version, fingerprint }, engineVersion: 1 };
  const kept = await keepPlacement({ ...origin, seed: 'test', day: 100, level: 'sub_1d', targetTimes: {}, answers });
  expect(kept.failure).toBeNull();
  expect(await loadProgress(scenario)).toMatchObject({ hasStarted: true, hasTested: true, progress: { level: 'sub_1d' } });
  const download = vi.fn<(name: string, text: string) => void>();
  expect(await exportHistory(download)).toEqual([{ key: 'history.exported' }]);
});

it('saves the longest part when an earlier failure is tried again', async () => {
  const full = fillStorage();
  const early = await keepTraining(session('one', 10));
  await keepTraining(session('one', 20));
  // A slower failure of a shorter part does not take the place of the longer one.
  await early.retry();
  full.mockRestore();
  expect((await early.retry()).failure).toBeNull();
  expect(await storedAnswers()).toEqual([20]);
  expect(heldEntries()).toEqual([]);
});

it('holds the longest part, and lets go only of what was saved', () => {
  hold(entry('one', 20));
  hold(entry('one', 10));
  expect(heldEntries()).toEqual([entry('one', 20)]);
  release(entry('one', 10));
  expect(heldEntries()).toEqual([entry('one', 20)]);
  release(entry('one', 20));
  expect(heldEntries()).toEqual([]);
});

it('does not save again what is already saved', async () => {
  const full = fillStorage();
  const kept = await keepTraining(session('one', 5));
  full.mockRestore();
  await kept.retry();
  expect(heldEntries()).toEqual([]);
});

it('goes on from what could not be saved, while the disk is full', async () => {
  await keepTraining(session('one', 5));
  const { progress: before } = await loadProgress(scenario);
  const full = fillStorage();
  const run = giveMany(start(before, { seed: 'two' }), 30);
  await keepTraining(run);
  expect(run.progress.level).not.toBe(before.level);
  expect((await loadProgress(scenario)).progress).toEqual(run.progress);
  full.mockRestore();
  expect((await loadProgress(scenario)).progress).toEqual(run.progress);
});

it('continues from the whole run when only its beginning was stored', async () => {
  const middle = session('one', 5);
  await keepTraining(middle);
  const full = fillStorage();
  const whole = giveMany(middle, 30);
  await keepTraining(whole);
  expect(whole.progress).not.toEqual(middle.progress);
  expect((await loadProgress(scenario)).progress).toEqual(whole.progress);
  full.mockRestore();
  await loadProgress(scenario);
});

it('saves what failed before together with the next Training', async () => {
  const full = fillStorage();
  await keepTraining(session('one', 5));
  full.mockRestore();
  await keepTraining(session('two', 7));
  expect((await storedAnswers()).toSorted()).toEqual([5, 7]);
  expect(heldEntries()).toEqual([]);
});

describe('exporting what could not be saved', () => {
  async function exportedAnswers(): Promise<number[]> {
    const download = vi.fn<(name: string, text: string) => void>();
    expect(await exportHistory(download)).toEqual([{ key: 'history.exported' }]);
    const { training = [] } = JSON.parse(download.mock.calls[0]?.[1] ?? '') as { training?: { answers: unknown[] }[] };
    return training.map(({ answers }) => answers.length);
  }

  it('puts it in the file while the disk is full, even when nothing else is stored', async () => {
    const full = fillStorage();
    await keepTraining(session('one', 5));
    expect(await exportedAnswers()).toEqual([5]);
    full.mockRestore();
    expect(await exportedAnswers()).toEqual([5]);
  });

  it('saves it first, when there is space again', async () => {
    const full = fillStorage();
    await keepTraining(session('one', 5));
    full.mockRestore();
    await exportedAnswers();
    expect(heldEntries()).toEqual([]);
  });
});

it('puts a run saved late before the ones that came after it, whatever the clock says', async () => {
  vi.useFakeTimers({ toFake: ['Date'], now: 9000 });
  await saveEntry(entry('ahead', 2));
  const add = IDBObjectStore.prototype.add;
  // Only the run of the middle does not fit.
  vi.spyOn(IDBObjectStore.prototype, 'add').mockImplementation(function (this: IDBObjectStore, value: { result?: { seed: string } }, key) {
    if (value.result?.seed === 'late') throw new DOMException('', 'QuotaExceededError');
    return add.call(this, value, key);
  });
  vi.setSystemTime(100);
  const late = giveMany(start((await loadProgress(scenario)).progress, { seed: 'late', today: 300 }), 1, () => false);
  await keepTraining(late);
  vi.setSystemTime(50);
  const next = giveMany(start((await loadProgress(scenario)).progress, { seed: 'next', today: 100 }), 6, () => false);
  await keepTraining(next);
  vi.restoreAllMocks();
  vi.useRealTimers();
  expect((await loadProgress(scenario)).progress).toEqual(next.progress);
  expect(heldEntries()).toEqual([]);
});

describe('a placement test saved in the middle', () => {
  const answers = session('any', 3).answers.map(({ question, attempt }) => ({ question, attempt }));
  const { id, version, fingerprint } = scenario;
  const placement = (count: number) => ({
    scenario: { id, version, fingerprint },
    engineVersion: 1,
    seed: 'test',
    day: 100,
    level: 'add_1d' as const,
    targetTimes: {},
    answers: answers.slice(0, count),
  });

  it('asks to keep the data only when it is over, because Firefox puts the request over the question', async () => {
    const first = await keepPlacement(placement(1), { isOver: false });
    expect(first.failure).toBeNull();
    expect(await first.mayLose).toBe(false);
    await keepPlacement(placement(2), { isOver: false });
    expect(persist).not.toHaveBeenCalled();
    expect(await (await keepPlacement(placement(3))).mayLose).toBe(true);
    expect(persist).toHaveBeenCalledTimes(1);
    expect(await storedAnswers()).toEqual([3]);
  });

  describe('and abandoned, on a page that closed before the browser could be asked', () => {
    beforeEach(async () => {
      await keepPlacement(placement(1), { isOver: false });
      expect(persist).not.toHaveBeenCalled();
      vi.resetModules();
    });

    it.each([
      ['another test', async () => {
        const page = await import('../src/ui/training/keepTraining');
        return (await page.keepPlacement({ ...placement(3), seed: 'other' })).mayLose;
      }],
      ['a Training', async () => (await (await import('../src/ui/training/keepTraining')).keepTraining(session('one', 3))).mayLose],
      ['a Climb', async () => {
        const page = await import('../src/ui/result/keepRun');
        return page.keepRun(play(load([climbAddSub]), 'ana', () => false) as EndedClimb)?.mayLose;
      }],
      ['an import', async () => {
        const { text } = await exportRuns(new Date(), [entry('from a file', 3)]);
        const page = await import('../src/ui/start/history');
        return (await page.importHistory({ text: async () => text })).mayLose;
      }],
    ])('asks at the end of %s', async (_name, finish) => {
      expect(await finish()).toBe(true);
      expect(persist).toHaveBeenCalledTimes(1);
    });

    it('does not ask again when the browser already keeps the data', async () => {
      vi.stubGlobal('navigator', { storage: { persist, persisted: async () => true } });
      const page = await import('../src/ui/training/keepTraining');
      expect(await (await page.keepPlacement({ ...placement(3), seed: 'other' })).mayLose).toBe(false);
      expect(persist).not.toHaveBeenCalled();
    });
  });
});

it('keeps the look that the run started with, also when it is saved after each answer', async () => {
  const look = { theme: 'banded', tilt: 'deg10' };
  await keepTraining(session('one', 2), { isOver: false, look });
  expect((await keepTraining(whole('one', 3), { look })).failure).toBeNull();
  const { training } = JSON.parse((await exportRuns(new Date())).text) as { training: { look?: unknown }[] };
  expect(training).toMatchObject([{ look }]);
});
