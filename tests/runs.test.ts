import { IDBFactory, IDBObjectStore } from 'fake-indexeddb';
import 'fake-indexeddb/auto';
import { beforeEach, afterEach, describe, expect, expectTypeOf, it, vi } from 'vitest';
import climbAddSub from '../scenarios/climb-add-sub.json';
import { leave, startClimb, type Climb, type EndedClimb } from '../src/core/engine/climb';
import type { StoredRun } from '../src/storage/runFormat';
import { exportRuns, importRuns, readRecord, saveRun } from '../src/storage/runs';
import { hit, miss, play } from './climbs';
import { asOperation } from './samples';
import { load, withValue, type Path } from './scenarios';

const scenario = load([climbAddSub]);
const today = new Date(2026, 0, 5, 23, 30);

beforeEach(() => vi.stubGlobal('indexedDB', new IDBFactory()));
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function ended(run: Climb): EndedClimb {
  if (run.state === 'playing') throw new Error('The run has not ended');
  return run;
}

/** Ends by mistakes. More hits give more points. */
function runOf(id: string, hits: number, endedAt = 1000): StoredRun {
  const { result, answers } = ended(play(scenario, 'ana', (answered) => answered < hits));
  return { id, endedAt, result, answers };
}

function changed(run: StoredRun, path: Path, value: unknown): StoredRun {
  return withValue(run, path, value) as StoredRun;
}

async function save(...runs: StoredRun[]): Promise<void> {
  for (const run of runs) await saveRun(run);
}

const exported = async () => (await exportRuns(today)).text;
const fileWith = (...runs: unknown[]) => JSON.stringify({ schema: 2, runs });
const recordId = async () => (await readRecord(scenario))?.id;

describe('saving a run', () => {
  it('keeps the run with every answer', async () => {
    const run = runOf('a', 7);
    await saveRun(run);
    expect(run.answers).toHaveLength(10);
    expect(await readRecord(scenario)).toEqual(run);
  });

  it('takes a whole climb and leaves the scenario out', async () => {
    const climb = ended(play(scenario, 'ana', () => true));
    await saveRun({ id: 'a', endedAt: 1000, ...climb });
    expect(await readRecord(scenario)).toEqual({ id: 'a', endedAt: 1000, result: climb.result, answers: climb.answers });
  });

  it('can be repeated, as React does with effects, but an id never changes its run', async () => {
    await save(runOf('a', 3), runOf('a', 3));
    await expect(saveRun(runOf('a', 9))).rejects.toThrow('a');
    expect(await readRecord(scenario)).toEqual(runOf('a', 3));
  });

  it('refuses what could not be imported back', async () => {
    await expect(saveRun(changed(runOf('a', 3), ['answers', 0, 'attempt', 'latencyMs'], NaN))).rejects.toThrow('latencyMs');
    expect(await recordId()).toBeUndefined();
  });
});

describe('the record', () => {
  it('is null before the first run', async () => {
    expect(await readRecord(scenario)).toBeNull();
  });

  it('is the highest total', async () => {
    await save(runOf('a', 3), runOf('b', 12), runOf('c', 7));
    expect(await recordId()).toBe('b');
  });

  it('stays with whoever got there first on a tie', async () => {
    await save(runOf('a', 5, 3000), runOf('b', 5, 1000), runOf('c', 5, 2000));
    expect(await recordId()).toBe('b');
  });

  it('ignores a run left in the middle, however high', async () => {
    let climb = startClimb(scenario, 'ana');
    for (let i = 0; i < 20; i += 1) climb = hit(climb);
    await save({ id: 'left', endedAt: 1, ...leave(climb) }, runOf('a', 2));
    expect(await recordId()).toBe('a');
    expect(await exported()).toContain('"left"');
  });

  it.each<[string, Path, unknown]>([
    ['scenario', ['result', 'scenario', 'id'], 'another'],
    ['version', ['result', 'scenario', 'version'], 2],
    ['fingerprint', ['result', 'scenario', 'fingerprint'], 'ffffffffffffffff'],
    ['engine version', ['result', 'engineVersion'], 2],
  ])('does not compare runs with another %s', async (_name, path, value) => {
    await save(runOf('a', 2), changed(runOf('b', 12), path, value));
    expect(await recordId()).toBe('a');
  });
});

describe('exporting and importing', () => {
  it('names the file with the local day and the suffix that git ignores', async () => {
    expect((await exportRuns(today)).name).toBe('carry-one-2026-01-05.carryone.json');
  });

  it('takes the history to an empty device, and the second time changes nothing', async () => {
    const climbs = Array.from({ length: 30 }, (_, seed) => {
      let climb = startClimb(scenario, `seed-${seed}`);
      // Real clocks give fractions of a millisecond.
      while (climb.state === 'playing') climb = (climb.answers.length * 7 + seed) % 11 < 9 ? hit(climb, 1234.1 + seed / 7) : miss(climb);
      return ended(climb);
    });
    await save(...climbs.map(({ result, answers }, i) => ({ id: `run-${i}`, endedAt: i, result, answers })));
    await save({ id: 'empty', endedAt: 0, ...leave(startClimb(scenario, 'ana')) });
    const file = await exported();

    vi.stubGlobal('indexedDB', new IDBFactory());
    expect(await importRuns(file)).toEqual({ ok: true, added: 31, unchanged: 0, conflicting: [] });
    expect(await exported()).toBe(file);
    expect(await importRuns(file)).toEqual({ ok: true, added: 0, unchanged: 31, conflicting: [] });
    expect(await exported()).toBe(file);
  });

  it('takes a run with multiplication to another device', async () => {
    const tables = ['mul_table_2_5', 'mul_table_6_9', 'mul_table_10_12'];
    const multiplying = load([withValue(climbAddSub, ['rungs', 0, 'skills'], tables)]);
    const { result, answers } = ended(play(multiplying, 'ana', (answered) => answered < 4));
    expect(answers.map(({ question }) => asOperation(question).prompt.operator)).toContain('multiply');
    const run: StoredRun = { id: 'a', endedAt: 1000, result, answers };
    await save(run);
    const file = await exported();

    vi.stubGlobal('indexedDB', new IDBFactory());
    expect(await importRuns(file)).toEqual({ ok: true, added: 1, unchanged: 0, conflicting: [] });
    expect(await readRecord(multiplying)).toEqual(run);
  });

  it('takes a run with division to another device', async () => {
    const divisions = ['div_table', 'div_exact_2d_1d', 'div_exact_3d_1d'];
    const dividing = load([withValue(climbAddSub, ['rungs', 0, 'skills'], divisions)]);
    const { result, answers } = ended(play(dividing, 'ana', (answered) => answered < 4));
    expect(answers.map(({ question }) => asOperation(question).prompt.operator)).toContain('divide');
    const run: StoredRun = { id: 'a', endedAt: 1000, result, answers };
    await save(run);
    const file = await exported();

    vi.stubGlobal('indexedDB', new IDBFactory());
    expect(await importRuns(file)).toEqual({ ok: true, added: 1, unchanged: 0, conflicting: [] });
    expect(await readRecord(dividing)).toEqual(run);
  });

  it('takes a run with chains to another device', async () => {
    const chained = load([withValue(climbAddSub, ['rungs', 0, 'skills'], ['chain_3step'])]);
    const { result, answers } = ended(play(chained, 'ana', (answered) => answered < 4));
    expect(answers.map(({ question }) => question.prompt.kind)).toContain('chain');
    const run: StoredRun = { id: 'a', endedAt: 1000, result, answers };
    await save(run);
    const file = await exported();

    vi.stubGlobal('indexedDB', new IDBFactory());
    expect(await importRuns(file)).toEqual({ ok: true, added: 1, unchanged: 0, conflicting: [] });
    expect(await readRecord(chained)).toEqual(run);
    expect(await exported()).toBe(file);
  });

  it.each<[string, Path, unknown]>([
    ['without steps', ['steps'], []],
    ['that multiplies after the first operation', ['steps', 0, 'operator'], 'multiply'],
    ['with an unknown key in a step', ['steps', 0, 'left'], 7],
    ['inside another chain', ['first', 'kind'], 'chain'],
  ])('refuses a chain %s', async (_name, path, value) => {
    const chained = load([withValue(climbAddSub, ['rungs', 0, 'skills'], ['chain_3step'])]);
    const { result, answers } = ended(play(chained, 'ana', () => false));
    const prompt: Path = ['answers', 0, 'question', 'prompt'];
    const stored = { id: 'a', endedAt: 1000, result, answers };
    expect(await importRuns(fileWith(stored))).toMatchObject({ ok: true });
    expect(await importRuns(fileWith(withValue(stored, [...prompt, ...path], value)))).toMatchObject({ ok: false });
  });

  // An older version called 80 in 10 × 7 off_by_ten. The file keeps what was said then.
  it('keeps the error types of a file from before products had their own', async () => {
    const multiplying = load([withValue(climbAddSub, ['rungs', 0, 'skills'], ['mul_table_10_12'])]);
    const { result, answers } = ended(play(multiplying, 'ana', () => false));
    const before = ['missed_carry', 'missed_borrow', 'off_by_one', 'off_by_ten', 'swapped_digits', 'unknown'];
    const runs = before.map((errorType, i) =>
      withValue({ id: `run-${i}`, endedAt: i, result, answers }, ['answers', 0, 'attempt', 'errorType'], errorType));
    expect(await importRuns(fileWith(...runs))).toEqual({ ok: true, added: 6, unchanged: 0, conflicting: [] });
    expect(JSON.parse(await exported())).toEqual({ schema: 5, runs });
  });

  it('reads a file from before the new areas, and exports it in the format of now', async () => {
    const runs = [runOf('a', 2)];
    expect(await importRuns(JSON.stringify({ schema: 1, runs }))).toMatchObject({ ok: true, added: 1 });
    expect(JSON.parse(await exported())).toEqual({ schema: 5, runs });
  });

  it('keeps the theme and the tilt of a run, and the runs from before them', async () => {
    const [before, plain, tilted] = [
      runOf('a', 2),
      { ...runOf('b', 3, 2000), look: { theme: 'mix' } },
      { ...runOf('c', 4, 3000), look: { theme: 'banded', tilt: 'deg4' } },
    ];
    expect(await importRuns(JSON.stringify({ schema: 3, runs: [before] }))).toMatchObject({ ok: true, added: 1 });
    await save(plain, tilted);
    const file = await exported();
    expect(JSON.parse(file)).toEqual({ schema: 5, runs: [before, plain, tilted] });
    vi.stubGlobal('indexedDB', new IDBFactory());
    expect(await importRuns(file)).toMatchObject({ ok: true, added: 3 });
    expect(await exported()).toBe(file);
  });

  it('joins two devices', async () => {
    await save(runOf('a', 2), runOf('b', 9, 2000));
    const file = await exported();
    vi.stubGlobal('indexedDB', new IDBFactory());
    await save(runOf('b', 9, 2000), runOf('c', 4, 3000));
    expect(await importRuns(file)).toEqual({ ok: true, added: 1, unchanged: 1, conflicting: [] });
    expect(JSON.parse(await exported())).toEqual({ schema: 5, runs: [runOf('a', 2), runOf('b', 9, 2000), runOf('c', 4, 3000)] });
  });

  it('keeps what is stored when the same id has another content, and says so', async () => {
    await save(runOf('a', 2));
    const file = fileWith(runOf('a', 9), runOf('b', 1), runOf('b', 3));
    expect(await importRuns(file)).toEqual({ ok: true, added: 1, unchanged: 0, conflicting: ['a', 'b'] });
    expect(JSON.parse(await exported())).toEqual({ schema: 5, runs: [runOf('a', 2), runOf('b', 1)] });
  });

  it('does not care about the order of the keys', async () => {
    await save(runOf('a', 2));
    const reversed = Object.fromEntries(Object.entries(runOf('a', 2)).reverse());
    expect(await importRuns(fileWith(reversed))).toMatchObject({ added: 0, unchanged: 1, conflicting: [] });
  });

  it.each([
    ['text that is not JSON', '{"schema": 1', { path: '', reason: 'not_json' }],
    ['a list', '[]', { path: '', reason: 'invalid' }],
    ['a scenario', JSON.stringify(climbAddSub), { path: 'runs', reason: 'invalid' }],
    ['a later format', '{"schema": 6, "history": []}', { path: 'schema', reason: 'other_schema' }],
  ])('refuses %s', async (_name, file, error) => {
    const imported = await importRuns(file);
    expect(imported.ok ? [] : imported.errors).toContainEqual(error);
  });

  it.each<[string, Path, unknown]>([
    ['a missing field', ['result', 'seed'], undefined],
    ['an unknown skill', ['answers', 0, 'attempt', 'skillTag'], 'add_9d'],
    ['a negative time', ['answers', 0, 'attempt', 'latencyMs'], -1],
    ['a time in text', ['answers', 0, 'attempt', 'firstKeyMs'], '1000'],
    ['an accuracy above 1', ['result', 'accuracy'], 1.1],
    ['a fingerprint of another shape', ['result', 'scenario', 'fingerprint'], 'zz'],
    ['a date that does not exist', ['endedAt'], 1e300],
    ['a total that is not the sum', ['result', 'total'], 77_777],
    ['other hits than its answers', ['result', 'hits'], 9],
    ['other mistakes than its answers', ['result', 'mistakes'], 9],
    ['a hit with an error type', ['answers', 0, 'attempt', 'errorType'], 'unknown'],
  ])('writes nothing when one run has %s', async (_name, path, value) => {
    const bad = changed(runOf('bad', 3), path, value);
    const field = path.map((key) => (typeof key === 'number' ? `[${key}]` : `.${key}`)).join('');
    expect(await importRuns(fileWith(runOf('good', 3), bad))).toEqual({
      ok: false,
      errors: [{ path: `runs[1]${field}`, reason: 'invalid' }],
    });
    expect(await recordId()).toBeUndefined();
  });
});

it('refuses a file with more errors than the browser can list', async () => {
  const broken = changed(runOf('a', 3), ['answers'], Array(130_000).fill(0));
  expect(await importRuns(fileWith(broken))).toEqual({ ok: false, errors: [{ path: '', reason: 'invalid' }] });
});

describe('a storage that fails', () => {
  it.each([
    ['is missing', undefined, 'blocked'],
    ['is denied', { open: () => { throw new DOMException('', 'SecurityError'); } }, 'blocked'],
    ['breaks', { open: () => { throw new DOMException('', 'UnknownError'); } }, 'failed'],
  ])('says so when it %s', async (_name, factory, reason) => {
    vi.stubGlobal('indexedDB', factory);
    const failure = { name: 'StorageError', reason };
    await expect(saveRun(runOf('a', 1))).rejects.toMatchObject(failure);
    await expect(readRecord(scenario)).rejects.toMatchObject(failure);
    await expect(exportRuns(today)).rejects.toMatchObject(failure);
    await expect(importRuns(fileWith())).rejects.toMatchObject(failure);
  });

  it('says so when everything was accepted but could not be written', async () => {
    const add = IDBObjectStore.prototype.add;
    vi.spyOn(IDBObjectStore.prototype, 'add').mockImplementation(function (this: IDBObjectStore, value: unknown) {
      const request = add.call(this, value);
      // One more request, whose answer comes after the run was accepted and before it is written.
      request.addEventListener('success', () => {
        this.get('a').onsuccess = () => this.transaction.abort();
      });
      return request;
    });
    await expect(saveRun(runOf('a', 3))).rejects.toMatchObject({ reason: 'failed' });
    expect(await recordId()).toBeUndefined();
  });

  it('leaves nothing of an import that fills it up halfway', async () => {
    const add = IDBObjectStore.prototype.add;
    vi.spyOn(IDBObjectStore.prototype, 'add').mockImplementation(function (this: IDBObjectStore, run: StoredRun) {
      if (run.id === 'b') throw new DOMException('', 'QuotaExceededError');
      return add.call(this, run);
    });
    await expect(importRuns(fileWith(runOf('a', 1), runOf('b', 1)))).rejects.toMatchObject({ reason: 'full' });
    expect(await recordId()).toBeUndefined();
  });
});

// Type check: a new error type or outcome in the core must reach the format of the file.
it('stores exactly what the engine produces', () => {
  expectTypeOf<EndedClimb['result']>().toExtend<StoredRun['result']>();
  expectTypeOf<StoredRun['result']>().toExtend<EndedClimb['result']>();
  expectTypeOf<EndedClimb['answers']>().toExtend<StoredRun['answers']>();
  expectTypeOf<StoredRun['answers']>().toExtend<EndedClimb['answers']>();
});
