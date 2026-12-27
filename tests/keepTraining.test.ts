import { IDBFactory } from 'fake-indexeddb';
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import climbAddSub from '../scenarios/climb-add-sub.json';
import type { EndedClimb } from '../src/core/engine/climb';
import { startOfTrack } from '../src/core/engine/trainingProgress';
import { exportRuns } from '../src/storage/runs';
import { keepRun } from '../src/ui/result/keepRun';
import { exportHistory } from '../src/ui/start/history';
import { keepOffer, keepPlacement, keepTraining, loadProgress } from '../src/ui/training/keepTraining';
import { play } from './climbs';
import { load } from './scenarios';
import { giveMany, scenario, start, track } from './trainings';

const nobody = startOfTrack(scenario);
const session = (seed: string, answers: number) => giveMany(start(nobody, { seed }), answers);
const persist = vi.fn<() => Promise<boolean>>();

beforeEach(() => {
  vi.stubGlobal('indexedDB', new IDBFactory());
  vi.stubGlobal('navigator', { storage: { persist } });
  persist.mockReset().mockResolvedValue(false);
});
afterEach(() => vi.unstubAllGlobals());

it('asks the browser to keep the data only after the first run', async () => {
  const first = await keepTraining(session('one', 3));
  expect(first.failure).toBeNull();
  expect(await first.mayLose).toBe(true);
  expect(await (await keepTraining(session('two', 3))).mayLose).toBe(false);
  expect(persist).toHaveBeenCalledTimes(1);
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
  expect(await loadProgress(scenario)).toMatchObject({ hasStarted: true, progress: { level: 'sub_1d' } });
  const download = vi.fn<(name: string, text: string) => void>();
  expect(await exportHistory(download)).toEqual([{ key: 'history.exported' }]);
});
