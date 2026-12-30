import { IDBFactory } from 'fake-indexeddb';
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import climbAddSub from '../scenarios/climb-add-sub.json';
import trainingFile from '../scenarios/training.json';
import type { EndedClimb } from '../src/core/engine/climb';
import { leaveSprint, type EndedSprint, type Sprint } from '../src/core/engine/sprint';
import { calendarDay } from '../src/storage/calendarDay';
import { exportRuns, hasCompleteRuns, importRuns, readRecord, saveRun } from '../src/storage/runs';
import { sprintEntry, type StoredSprint } from '../src/storage/sprintFormat';
import { offerEntry, readProgress } from '../src/storage/training';
import { keyOf } from '../src/storage/trainingFormat';
import { readRecordReached, readRecordTotal } from '../src/ui/recordTotal';
import { keepRun } from '../src/ui/result/keepRun';
import { play } from './climbs';
import { load, loadTraining, withValue } from './scenarios';
import { ended, give, scenario, start } from './sprints';

const climb = load([climbAddSub]);
const training = loadTraining(trainingFile);
const day = calendarDay(new Date(2026, 0, 5));
const today = new Date(2026, 0, 5);
const look = { theme: 'blue', tilt: 'four' };

beforeEach(() => vi.stubGlobal('indexedDB', new IDBFactory()));
afterEach(() => vi.unstubAllGlobals());

/** Hits and then mistakes, until the time is over or, with `leftAt`, before that. */
function played(hits: number, mistakes = 0, elapsedMs = 120_000, rules = scenario): EndedSprint {
  let run: Sprint = start('seed-1', rules);
  for (let i = 0; i < hits + mistakes; i += 1) run = give(run, i < hits);
  return ended(leaveSprint(run, elapsedMs));
}

const entry = (id: string, run: EndedSprint, endedAt = 1000): StoredSprint => sprintEntry(run, { id, endedAt, day, look });
const climbOf = (id: string, hits: number) => {
  const { result, answers } = play(climb, 'ana', (answered) => answered < hits) as EndedClimb;
  return { id, endedAt: 500, result, answers };
};
const exported = async () => (await exportRuns(today)).text;
const recordId = async (rules = scenario) => (await readRecord(rules))?.id;

/** The database as the game before the Sprint made it. */
async function openBefore(): Promise<IDBDatabase> {
  const opening = indexedDB.open('carry-one', 2);
  opening.onupgradeneeded = () => {
    const rules = ['scenario.id', 'scenario.version', 'scenario.fingerprint', 'engineVersion', 'total'];
    const runs = opening.result.createObjectStore('runs', { keyPath: 'id' });
    runs.createIndex('by_rules_and_total', rules.map((field) => `result.${field}`));
    for (const store of [runs, opening.result.createObjectStore('training')]) {
      store.createIndex('by_end', 'endedAt');
      store.createIndex('by_order', 'order');
    }
  };
  await new Promise((resolve, reject) => {
    opening.onsuccess = resolve;
    opening.onerror = () => reject(opening.error as DOMException);
  });
  return opening.result;
}

describe('saving a Sprint', () => {
  it('keeps every answer, and which rules and questions it had', async () => {
    const run = played(3, 1);
    await saveRun(entry('a', run));
    const { id, version, fingerprint } = scenario;
    expect(await readRecord(scenario)).toEqual(entry('a', run));
    expect((await readRecord(scenario))?.result).toMatchObject({
      scenario: { id, version, fingerprint },
      engineVersion: run.result.engineVersion,
      seed: 'seed-1',
    });
  });

  it('can be repeated, but an id never changes its run, not even to a longer one or to a Climb', async () => {
    await saveRun(entry('a', played(3)));
    await saveRun(entry('a', played(3)));
    await expect(saveRun(entry('a', played(4)))).rejects.toThrow('a');
    await expect(saveRun(climbOf('a', 20))).rejects.toThrow('a');
    expect(await readRecord(scenario)).toEqual(entry('a', played(3)));
  });

  it('refuses a run left in the middle that says it counts', async () => {
    const left = withValue(entry('a', played(3, 0, 60_000)), ['result', 'countsForRecord'], true) as StoredSprint;
    await expect(saveRun(left)).rejects.toThrow('countsForRecord');
  });
});

describe('the record of a Sprint', () => {
  const other = { ...scenario, id: 'sprint-other' };

  it('is apart from the ones of other difficulties and of the Climb', async () => {
    await saveRun(entry('a', played(3)));
    await saveRun(entry('b', played(9, 0, 120_000, other)));
    await saveRun(climbOf('c', 20));
    expect(await recordId()).toBe('a');
    expect(await recordId(other)).toBe('b');
    expect((await readRecord(climb))?.id).toBe('c');
  });

  it('ignores a run left before the time, and one without points', async () => {
    await saveRun(entry('left', played(9, 0, 119_999)));
    await saveRun(entry('zero', played(0, 2)));
    expect(await readRecordTotal(scenario)).toBeNull();
    const whole = played(2);
    await saveRun(entry('whole', whole));
    expect(await readRecordReached(scenario)).toEqual({ total: whole.result.total });
  });

  it('is the oldest on a tie', async () => {
    await saveRun(entry('new', played(5), 3000));
    await saveRun(entry('old', played(5), 2000));
    expect(await recordId()).toBe('old');
  });

  it('comes with the run that the result screen keeps', async () => {
    const first = played(2);
    expect(await keepRun(first, day, look)?.kept).toMatchObject({ record: null, failure: null });
    expect(await keepRun(played(4), day, look)?.kept).toMatchObject({ record: first.result.total, failure: null });
    expect(keepRun(played(0), day, look)).toBeNull();
    expect(await hasCompleteRuns()).toBe(true);
  });
});

describe('what was already on the device', () => {
  it('stays the same when the game with the Sprint opens it, the Training included', async () => {
    const before = climbOf('old', 7);
    const offer = offerEntry({ seed: 'old' }, { level: 'add_1d', targetTime: 1500 });
    const database = await openBefore();
    const writing = database.transaction(['runs', 'training'], 'readwrite');
    writing.objectStore('runs').add(before);
    writing.objectStore('training').add(offer, keyOf(offer));
    await new Promise((resolve) => (writing.oncomplete = resolve));
    database.close();
    await saveRun(entry('a', played(3)));
    expect(await readRecord(climb)).toEqual(before);
    expect(await recordId()).toBe('a');
    expect(JSON.parse(await exported())).toMatchObject({ runs: [before], training: [offer] });
    expect((await readProgress(training)).progress.targetTimes).toEqual({ add_1d: 1500 });
  });

  it('is not opened by a page from before, which would take a Sprint for a damaged run', async () => {
    await saveRun(entry('a', played(3)));
    await expect(openBefore()).rejects.toMatchObject({ name: 'VersionError' });
  });
});

describe('a file', () => {
  it('takes the Sprints to another device, with their records, and adds nothing twice', async () => {
    await saveRun(climbOf('c', 7));
    await saveRun(entry('a', played(3)));
    const text = await exported();
    expect(JSON.parse(text)).toMatchObject({ schema: 6, runs: [{ id: 'c' }], sprints: [{ id: 'a' }] });
    vi.stubGlobal('indexedDB', new IDBFactory());
    expect(await importRuns(text)).toEqual({ ok: true, added: 2, unchanged: 0, conflicting: [] });
    expect(await importRuns(text)).toEqual({ ok: true, added: 0, unchanged: 2, conflicting: [] });
    expect(await readRecord(scenario)).toEqual(entry('a', played(3)));
    expect(await exported()).toBe(text);
  });

  it('has a Sprint that could not be saved: it may be the only copy', async () => {
    const { text } = await exportRuns(today, [entry('held', played(3))]);
    expect(JSON.parse(text)).toMatchObject({ sprints: [{ id: 'held' }] });
  });

  it.each([1, 2, 3, 4])('from before the Sprint still comes in: schema %i', async (schema) => {
    expect(await importRuns(JSON.stringify({ schema, runs: [climbOf('c', 7)] }))).toMatchObject({ ok: true, added: 1 });
  });

  it('with a damaged Sprint says where, and changes nothing', async () => {
    const broken = withValue(entry('a', played(3)), ['result', 'hits'], 99);
    expect(await importRuns(JSON.stringify({ schema: 5, runs: [climbOf('c', 7)], sprints: [broken] }))).toEqual({
      ok: false,
      errors: [{ path: 'sprints[0].result.hits', reason: 'invalid' }],
    });
    expect(await readRecord(climb)).toBeNull();
  });
});

describe('the Training, after a Sprint', () => {
  it('has the mistakes to review from the next day on, and has not started', async () => {
    const run = played(1, 1);
    await saveRun(entry('a', run));
    const { progress, hasStarted, hasTested, unreadable } = await readProgress(training);
    expect(progress.reviews.queue).toEqual([
      { skillTag: run.answers[1]?.question.skillTag, passed: 0, hits: 0, dueOn: day + 1 },
    ]);
    expect(progress.level).toBe(training.track[0]?.skill);
    expect({ hasStarted, hasTested, unreadable }).toEqual({ hasStarted: false, hasTested: false, unreadable: 0 });
  });

  it('counts a Sprint that could not be saved yet', async () => {
    const { progress, hasStarted } = await readProgress(training, [entry('a', played(0, 1))]);
    expect(progress.reviews.queue).toHaveLength(1);
    expect(hasStarted).toBe(false);
  });

  it('has a mistake after an older one, even when the clock went back', async () => {
    const late = 90 * 86_400_000;
    await saveRun({ ...entry('ahead', played(0, 1), late), day: day + 60 });
    await saveRun(entry('back', played(0, 1), late - 60 * 86_400_000));
    const { progress } = await readProgress(training);
    expect(progress.reviews.queue).toEqual([expect.objectContaining({ dueOn: day + 1 })]);
  });

  it('does not pass a review with a right answer', async () => {
    const run = played(8);
    const [first] = run.answers;
    const missed = { ...entry('missed', played(0, 1), 1000), day: day - 5 };
    await saveRun(missed);
    await saveRun(entry('hits', run, 2000));
    const { progress } = await readProgress(training);
    // The same seed, so the first question is of the same level.
    expect(run.answers.filter(({ question }) => question.skillTag === first?.question.skillTag).length).toBeGreaterThan(1);
    expect(progress.reviews.queue).toEqual([{ skillTag: first?.question.skillTag, passed: 0, hits: 0, dueOn: day - 4 }]);
  });
});
