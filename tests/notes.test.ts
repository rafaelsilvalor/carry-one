import { IDBFactory, IDBObjectStore } from 'fake-indexeddb';
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import climbAddSub from '../scenarios/climb-add-sub.json';
import type { EndedClimb } from '../src/core/engine/climb';
import { exportRuns } from '../src/storage/runs';
import { play } from './climbs';
import { load } from './scenarios';

/** As in the browser, with its keys as properties. */
const newStorage = (): Storage =>
  Object.create(
    {
      getItem(this: Record<string, string>, key: string) {
        return this[key] ?? null;
      },
      setItem(this: Record<string, string>, key: string, value: string) {
        this[key] = value;
      },
      removeItem(this: Record<string, string>, key: string) {
        Reflect.deleteProperty(this, key);
      },
    },
  ) as Storage;

let storage: Storage;
beforeEach(() => {
  storage = newStorage();
  vi.stubGlobal('localStorage', storage);
  vi.stubGlobal('indexedDB', new IDBFactory());
  vi.stubGlobal('navigator', { storage: { persist: () => Promise.resolve(false) } });
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

/** Another page of the game, on the same device. */
async function openPage() {
  vi.resetModules();
  return { ...(await import('../src/ui/result/keepRun')), ...(await import('../src/ui/result/unsaved')) };
}

const runWith = (hits: number) => play(load([climbAddSub]), 'ana', (answered) => answered < hits) as EndedClimb;
const totals = async () => (JSON.parse((await exportRuns(new Date())).text) as { runs: { result: { total: number } }[] }).runs.map(({ result }) => result.total);

it('leaves the run on the device at once, before the database answers', async () => {
  const page = await openPage();
  const keeping = page.keepRun(runWith(5));
  expect(Object.keys(storage)).toHaveLength(1);
  await keeping?.kept;
  expect(Object.keys(storage)).toEqual([]);
});

it('saves in the next page what this one could not', async () => {
  const full = vi.spyOn(IDBObjectStore.prototype, 'add').mockImplementation(() => {
    throw new DOMException('', 'QuotaExceededError');
  });
  const run = runWith(5);
  expect(await (await openPage()).keepRun(run)?.kept).toMatchObject({ failure: 'full' });
  full.mockRestore();
  expect(await totals()).toEqual([]);

  const next = await openPage();
  expect(next.heldEntries()).toHaveLength(1);
  await next.saveEarlier();
  expect(await totals()).toEqual([run.result.total]);
  expect(Object.keys(storage)).toEqual([]);
});

it('keeps it once, when it was saved and the page closed before erasing the note', async () => {
  const run = runWith(5);
  const page = await openPage();
  const keeping = page.keepRun(run);
  const left = { ...storage };
  await keeping?.kept;
  Object.assign(storage, left);
  await (await openPage()).saveEarlier();
  expect(await totals()).toEqual([run.result.total]);
  expect(Object.keys(storage)).toEqual([]);
});

it('ignores a damaged note, and what is of others', async () => {
  storage.setItem('carry-one.unsaved.x', '{"id":');
  storage.setItem('carry-one.unsaved.y', '{"id": 1}');
  storage.setItem('carry-one.locale', 'en');
  expect((await openPage()).heldEntries()).toEqual([]);
});

it('still saves where the browser blocks it', async () => {
  vi.stubGlobal('localStorage', undefined);
  expect(await (await openPage()).keepRun(runWith(5))?.kept).toMatchObject({ failure: null });
});
