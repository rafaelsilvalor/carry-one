import { IDBFactory, IDBObjectStore } from 'fake-indexeddb';
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import climbAddSub from '../scenarios/climb-add-sub.json';
import { leave, startClimb, type EndedClimb } from '../src/core/engine/climb';
import { StorageError } from '../src/storage/database';
import { exportRuns, importRuns } from '../src/storage/runs';
import { keepRun, type Keeping } from '../src/ui/result/keepRun';
import { failureOf, storageProblem } from '../src/ui/screenText';
import { exportHistory, importHistory, importReport } from '../src/ui/start/history';
import { hit, play } from './climbs';
import { load } from './scenarios';

const scenario = load([climbAddSub]);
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

const runWith = (hits: number) => play(scenario, 'ana', (answered) => answered < hits) as EndedClimb;

function keep(run: EndedClimb): Keeping {
  const keeping = keepRun(run);
  if (keeping === null) throw new Error('Not kept');
  return keeping;
}

async function stored() {
  const { text } = await exportRuns(new Date());
  return (JSON.parse(text) as { runs: { id: string; endedAt: number }[] }).runs;
}

/** Everything can be read, but nothing fits. */
function fillStorage() {
  return vi.spyOn(IDBObjectStore.prototype, 'add').mockImplementation(() => {
    throw new DOMException('', 'QuotaExceededError');
  });
}

const file = (text: string) => ({ text: () => Promise.resolve(text) });
const keys = (texts: { key: string }[]) => texts.map(({ key }) => key);

describe('keeping a run', () => {
  it('gives the record from before the run', async () => {
    const first = runWith(5);
    expect(await keep(first).kept).toMatchObject({ record: null, failure: null });
    expect(await keep(runWith(7)).kept).toMatchObject({ record: first.result.total, failure: null });
  });

  it('saves once, and keeps the same record, when it is called twice', async () => {
    const run = runWith(5);
    expect(keepRun(run)).toBe(keepRun(run));
    expect(await keep(run).kept).toMatchObject({ record: null });
    expect(await stored()).toHaveLength(1);
  });

  it('keeps a run left in the middle, but not one without answers', async () => {
    expect(keepRun(leave(startClimb(scenario, 'ana')))).toBeNull();
    await keep(leave(hit(startClimb(scenario, 'ana')))).kept;
    expect(await stored()).toHaveLength(1);
  });

  it('says why it failed, and trying again saves it with the same id', async () => {
    const working = indexedDB;
    vi.stubGlobal('indexedDB', undefined);
    const keeping = keep(runWith(5));
    expect(await keeping.kept).toMatchObject({ record: undefined, failure: 'blocked' });
    expect(await keeping.mayLose).toBe(false);
    vi.stubGlobal('indexedDB', working);
    expect(await keeping.retry().kept).toMatchObject({ record: null, failure: null });
    expect(await keeping.retry().kept).toMatchObject({ failure: null });
    expect(await stored()).toHaveLength(1);
  });

  it('keeps the record it has read when saving fails, also while trying again', async () => {
    const first = runWith(5);
    await keep(first).kept;
    const full = fillStorage();
    const failed = keep(runWith(7));
    const known = { record: first.result.total };
    expect(await failed.kept).toMatchObject({ ...known, failure: 'full' });
    const working = indexedDB;
    vi.stubGlobal('indexedDB', undefined);
    const again = failed.retry();
    expect(await again.kept).toMatchObject({ ...known, failure: 'blocked' });
    vi.stubGlobal('indexedDB', working);
    full.mockRestore();
    expect(await again.retry().kept).toMatchObject({ ...known, failure: null });
  });

  it('saves a run that failed before, together with the next one', async () => {
    const full = fillStorage();
    const lost = runWith(7);
    expect(await keep(lost).kept).toMatchObject({ failure: 'full' });
    full.mockRestore();
    expect(await keep(runWith(5)).kept).toMatchObject({ record: lost.result.total, failure: null });
    expect(await stored()).toHaveLength(2);
  });

  it('counts no record in a run without points', async () => {
    await keep(runWith(0)).kept;
    expect(await keep(runWith(5)).kept).toMatchObject({ record: null });
  });

  it('warns of nothing when the run was not even saved', async () => {
    const full = fillStorage();
    const failed = keep(runWith(5));
    expect(await failed.mayLose).toBe(false);
    expect(persist).not.toHaveBeenCalled();
    full.mockRestore();
    expect(await failed.retry().mayLose).toBe(true);
  });

  it('warns when the browser cannot promise anything', async () => {
    vi.stubGlobal('navigator', {});
    expect(await keep(runWith(5)).mayLose).toBe(true);
  });

  it('asks the browser to keep the data only after the first run', async () => {
    expect(await keep(runWith(5)).mayLose).toBe(true);
    expect(await keep(runWith(6)).mayLose).toBe(false);
    expect(persist).toHaveBeenCalledTimes(1);
  });

  it('warns of nothing when the browser agrees', async () => {
    persist.mockResolvedValue(true);
    expect(await keep(runWith(5)).mayLose).toBe(false);
  });
});

describe('the report of an import', () => {
  it('counts what came, what was here and what is different', () => {
    expect(importReport({ ok: true, added: 2, unchanged: 1, conflicting: ['a'] })).toEqual([
      { key: 'history.added', values: { count: 2 } },
      { key: 'history.unchanged', values: { count: 1 } },
      { key: 'history.conflicting', values: { count: 1 } },
    ]);
  });

  it('says when the file has no runs', () => {
    expect(keys(importReport({ ok: true, added: 0, unchanged: 0, conflicting: [] }))).toEqual(['history.emptyFile']);
  });

  it.each([
    ['not a file of the game', 'hello', 'history.notJson'],
    ['another version', '{"schema":5,"runs":[]}', 'history.otherSchema'],
    ['a broken run', '{"schema":1,"runs":[{}]}', 'history.invalid'],
  ])('refuses %s in plain words', async (_name, text, reason) => {
    expect(keys((await importHistory(file(text))).report)).toEqual(['history.importFailed', reason]);
  });

  it('refuses a file that cannot be read', async () => {
    const gone = { text: () => Promise.reject(new DOMException('Gone', 'NotReadableError')) };
    expect(keys((await importHistory(gone)).report)).toEqual(['history.importFailed', 'history.notJson']);
  });

  it('says that the storage is the problem', async () => {
    vi.stubGlobal('indexedDB', undefined);
    expect(keys((await importHistory(file('{"schema":1,"runs":[]}'))).report)).toEqual(['history.importFailed', 'storage.blocked']);
  });
});

describe('the first runs of a device, when they are imported', () => {
  it('ask the browser to keep them, once, and warn when it does not', async () => {
    await keep(runWith(5)).kept;
    const { text } = await exportRuns(new Date());
    vi.stubGlobal('indexedDB', new IDBFactory());
    persist.mockClear();
    expect(await (await importHistory(file(text))).mayLose).toBe(true);
    expect(await (await importHistory(file(text))).mayLose).toBe(false);
    expect(persist).toHaveBeenCalledTimes(1);
  });
});

describe('exporting', () => {
  it('downloads a file that another device imports', async () => {
    await keep(runWith(5)).kept;
    const download = vi.fn<(name: string, text: string) => void>();
    expect(keys(await exportHistory(download))).toEqual(['history.exported']);
    const [name, text] = download.mock.calls[0] ?? [];
    expect(name).toMatch(/\.carryone\.json$/);
    vi.stubGlobal('indexedDB', new IDBFactory());
    expect(await importRuns(text ?? '')).toMatchObject({ ok: true, added: 1 });
  });

  it('says how many damaged runs stayed out of the file', async () => {
    await keep(runWith(5)).kept;
    const [good] = await stored();
    const opening = indexedDB.open('carry-one');
    await new Promise((resolve) => (opening.onsuccess = resolve));
    const writing = opening.result.transaction('runs', 'readwrite');
    writing.objectStore('runs').put({ id: 'broken' });
    await new Promise((resolve) => (writing.oncomplete = resolve));
    opening.result.close();
    const download = vi.fn<(name: string, text: string) => void>();
    expect(await exportHistory(download)).toEqual([
      { key: 'history.exported' },
      { key: 'history.leftOut', values: { count: 1 } },
    ]);
    expect((JSON.parse(download.mock.calls[0]?.[1] ?? '') as { runs: unknown[] }).runs).toEqual([good]);
  });

  it('has nothing to download before the first run', async () => {
    const download = vi.fn();
    expect(keys(await exportHistory(download))).toEqual(['history.nothingToExport']);
    expect(download).not.toHaveBeenCalled();
  });
});

it('explains each way the storage can fail', () => {
  for (const reason of ['blocked', 'full', 'outdated', 'failed'] as const) {
    expect(storageProblem('result.saveFailed', failureOf(new StorageError(reason, null)))).toEqual([
      { key: 'result.saveFailed' },
      { key: `storage.${reason}` },
    ]);
  }
  expect(failureOf(new Error('Anything else'))).toBe('failed');
});
