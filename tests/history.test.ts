import { IDBFactory } from 'fake-indexeddb';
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
afterEach(() => vi.unstubAllGlobals());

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
    ['another version', '{"schema":2,"runs":[]}', 'history.otherSchema'],
    ['a broken run', '{"schema":1,"runs":[{}]}', 'history.invalid'],
  ])('refuses %s in plain words', async (_name, text, reason) => {
    expect(keys(await importHistory(file(text)))).toEqual(['history.importFailed', reason]);
  });

  it('refuses a file that cannot be read', async () => {
    const gone = { text: () => Promise.reject(new DOMException('Gone', 'NotReadableError')) };
    expect(keys(await importHistory(gone))).toEqual(['history.importFailed', 'history.notJson']);
  });

  it('says that the storage is the problem', async () => {
    vi.stubGlobal('indexedDB', undefined);
    expect(keys(await importHistory(file('{"schema":1,"runs":[]}')))).toEqual(['history.importFailed', 'storage.blocked']);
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

  it('has nothing to download before the first run', async () => {
    const download = vi.fn();
    expect(keys(await exportHistory(download))).toEqual(['history.nothingToExport']);
    expect(download).not.toHaveBeenCalled();
  });
});

it('explains each way the storage can fail', () => {
  for (const reason of ['blocked', 'full', 'failed'] as const) {
    expect(storageProblem('result.saveFailed', failureOf(new StorageError(reason, null)))).toEqual([
      { key: 'result.saveFailed' },
      { key: `storage.${reason}` },
    ]);
  }
  expect(failureOf(new Error('Anything else'))).toBe('failed');
});
