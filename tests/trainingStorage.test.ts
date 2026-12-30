import { IDBFactory, IDBObjectStore } from 'fake-indexeddb';
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, expectTypeOf, it, vi } from 'vitest';
import climbAddSub from '../scenarios/climb-add-sub.json';
import type { EndedClimb } from '../src/core/engine/climb';
import { createRandom } from '../src/core/engine/random';
import { recordAnswer } from '../src/core/engine/reviews';
import type { SkillTag } from '../src/core/engine/question';
import { leaveTraining, type Training, type TrainingResult } from '../src/core/engine/training';
import { acceptOffer, startOfTrack, type TargetTimeOffer, type TrainingProgress } from '../src/core/engine/trainingProgress';
import { calendarDay } from '../src/storage/calendarDay';
import { exportRuns, hasRuns, importRuns, readRecord, saveRun } from '../src/storage/runs';
import { saveEntry } from '../src/storage/saveEntry';
import { offerEntry, placementEntry, readProgress, trainingEntry, type Placement } from '../src/storage/training';
import type { Entry, StoredTrainingRun } from '../src/storage/trainingFormat';
import { play } from './climbs';
import { load, withValue, type Path } from './scenarios';
import { at, give, giveMany, luck, scenario, start, today, track } from './trainings';

const climbs = load([climbAddSub]);
const nobody = startOfTrack(scenario);
const [first, second, third] = track as [SkillTag, SkillTag, SkillTag, ...SkillTag[]];
/** Close to the end of the track, the only place with offers. */
const nearEnd = at(track.at(-2) as SkillTag);
const { version, fingerprint } = scenario;

beforeEach(newDevice);
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

function newDevice(): void {
  vi.stubGlobal('indexedDB', new IDBFactory());
}

const save = async (entry: Entry | null) => {
  if (entry !== null) await saveEntry(entry);
};
const saveTraining = (run: Training, endedAt: number) => save(trainingEntry(run, endedAt));
const saveOffer = (run: Training, offer: TargetTimeOffer) => save(offerEntry(run, offer));
const savePlacement = (placement: Placement) => save(placementEntry(placement));

const known = async () => (await readProgress(scenario)).progress;
const exported = async () => (await exportRuns(new Date(2026, 0, 5))).text;
const parsed = async () => JSON.parse(await exported()) as { schema: number; runs: unknown[]; training?: unknown[] };
const session = (seed: string, answers: number, progress: TrainingProgress = nobody, day = today) =>
  giveMany(start(progress, { seed, today: day }), answers);

function test(seed: string, level: SkillTag, targetTimes: TrainingProgress['targetTimes'] = {}) {
  const answers = session(seed, 5).answers.map(({ question, attempt }) => ({ question, attempt }));
  return { seed, level, targetTimes, answers, endedAt: 1, day: today, scenario: { id: 'training', version, fingerprint }, engineVersion: 1 };
}

function climbOf(id: string, endedAt: number, day?: number) {
  const { result, answers } = play(climbs, id, () => false) as EndedClimb;
  return { id, endedAt, ...(day === undefined ? {} : { day }), result, answers };
}

/** Writes straight into a store, as a defect or another program would. */
async function write(storeName: string, value: unknown, key?: string): Promise<void> {
  const database = await new Promise<IDBDatabase>((resolve) => {
    const opening = indexedDB.open('carry-one');
    opening.onsuccess = () => resolve(opening.result);
  });
  const transaction = database.transaction(storeName, 'readwrite');
  transaction.objectStore(storeName).put(value, key);
  await new Promise((resolve) => (transaction.oncomplete = resolve));
  database.close();
}

describe('the progress of the Training', () => {
  it('is the start of the track on a new device', async () => {
    expect(await readProgress(scenario)).toEqual({ progress: nobody, hasStarted: false, hasTested: false, unreadable: 0 });
  });

  it('comes back as it was: level, count, target times, mastered levels and reviews', async () => {
    await savePlacement(test('test', second, { [first]: 1800 }));
    let progress = await known();
    expect(progress).toMatchObject({ level: second, targetTimes: { [first]: 1800 } });
    for (let i = 0; i < 6; i += 1) {
      const run = giveMany(start(progress, { seed: `run-${i}`, today: today + i }), 45, luck(93, `run-${i}`));
      await saveTraining(run, 100 + i);
      progress = run.progress;
      const [offer] = leaveTraining(run).result.offers;
      if (offer !== undefined) {
        await saveOffer(run, offer);
        progress = acceptOffer(progress, offer);
      }
      expect({ ...(await known()), mastered: [] }).toEqual({ ...progress, mastered: [] });
      expect(new Set((await known()).mastered)).toEqual(new Set(progress.mastered));
    }
    expect(progress.mastered.length).toBeGreaterThan(1);
    expect(progress.mastered).not.toContain(progress.level);
    expect(progress.targetTimes).toEqual({ [first]: 1800 });
    expect(progress.reviews.queue.length).toBeGreaterThan(0);
    expect(await readProgress(scenario)).toMatchObject({ hasStarted: true, hasTested: true, unreadable: 0 });
  });

  it('comes back with every shorter time taken in the last level', async () => {
    const last = track.at(-1) as SkillTag;
    let progress = nearEnd;
    for (let i = 0; i < 4; i += 1) {
      const run = giveMany(start(progress, { seed: `run-${i}`, today: today + i }), 60);
      await saveTraining(run, 100 + i);
      const [offer] = leaveTraining(run).result.offers;
      if (offer === undefined) throw new Error('No offer');
      await saveOffer(run, offer);
      progress = acceptOffer(run.progress, offer);
      expect({ ...(await known()), mastered: [] }).toEqual({ ...progress, mastered: [] });
      expect(new Set((await known()).mastered)).toEqual(new Set(progress.mastered));
    }
    // 25 s, and 10% less four times.
    expect(progress).toMatchObject({ level: last, targetTimes: { [last]: 16_403 } });
  });

  it('comes from the runs of training@1 too, with the offers of any level', async () => {
    const run = giveMany(start(at(first, { mastered: [first] }), { seed: 'old' }), 30);
    const entry = trainingEntry(run, 1) as StoredTrainingRun;
    const offers = [{ level: first, targetTime: 2700 }];
    const old = { ...entry, result: { ...entry.result, scenario: { ...entry.result.scenario, version: 1, fingerprint: '78e1e7f20cd4dfe0' }, offers } };
    const file = { schema: 3, runs: [], training: [old, offerEntry(run, { level: first, targetTime: 2700 })] };
    expect(await importRuns(JSON.stringify(file))).toMatchObject({ ok: true, added: 1 });
    expect(await known()).toMatchObject({ level: run.progress.level, mastered: run.progress.mastered, targetTimes: { [first]: 2700 } });
    expect(await exported()).toContain('78e1e7f20cd4dfe0');
  });

  it('takes from the test a time longer than the reference one', async () => {
    await savePlacement(test('test', second, { [first]: 4200 }));
    const file = await exported();
    newDevice();
    await importRuns(file);
    expect(await known()).toMatchObject({ level: second, targetTimes: { [first]: 4200 } });
  });

  it('keeps a firm level firm', async () => {
    const missed = giveMany(start(nobody, { seed: 'missed' }), 1, () => false);
    await saveTraining(missed, 1);
    let progress = await known();
    for (const day of [1, 4, 11, 25]) {
      const run = giveMany(start(progress, { seed: `day-${day}`, today: today + day }), 25);
      await saveTraining(run, 1 + day);
      progress = await known();
    }
    expect(progress.reviews).toEqual({ queue: [], firm: [first] });
  });

  it('stores a run in the middle, and then the longer one, in any order', async () => {
    const middle = session('one', 7);
    const whole = giveMany(middle, 5);
    await saveTraining(middle, 1);
    expect(await known()).toEqual(middle.progress);
    await saveTraining(whole, 2);
    await saveTraining(middle, 3);
    expect(await known()).toEqual(whole.progress);
    expect((await parsed()).training).toHaveLength(1);
  });

  it('changes nothing when the same thing is saved again, at another time', async () => {
    const run = session('one', 7);
    await saveTraining(run, 1);
    await saveOffer(run, { level: first, targetTime: 2700 });
    const before = await exported();
    await saveTraining(run, 9);
    await saveOffer(run, { level: first, targetTime: 2700 });
    expect(await exported()).toBe(before);
  });

  it('never changes a run into another one with the same seed', async () => {
    await saveTraining(session('one', 7), 1);
    const other = giveMany(start(nobody, { seed: 'one' }), 9, () => false);
    await expect(saveTraining(other, 1)).rejects.toThrow('training:one');
    expect(await known()).toEqual(session('one', 7).progress);
  });

  it('takes the end by the time over the same run left, and nothing else that differs', async () => {
    const run = session('one', 7);
    const [left, whole] = [leaveTraining(run), leaveTraining(run, scenario.durationMs)];
    await saveTraining(left, 1);
    const entry = trainingEntry(whole, 2) as StoredTrainingRun;
    await expect(save({ ...entry, day: today + 1 })).rejects.toThrow('training:one');
    expect((await parsed()).training).toMatchObject([{ day: today, result: { outcome: 'left' } }]);
    await save(entry);
    expect((await parsed()).training).toMatchObject([{ day: today, result: { outcome: 'time' } }]);
  });

  it('keeps nothing of a run without answers', async () => {
    await saveTraining(start(nobody), 1);
    await savePlacement({ ...test('test', second), answers: [] });
    expect(await hasRuns()).toBe(false);
  });

  it('keeps the runs of two tabs that started from the same progress', async () => {
    const [one, two] = [session('one', 6), session('two', 7)];
    await Promise.all([saveTraining(one, 1), saveTraining(two, 2)]);
    expect((await known()).counting).toHaveLength(13);
  });

  it('never makes a record, and shows in the history of the device', async () => {
    await saveTraining(session('one', 30), 1);
    expect(await readRecord(scenario)).toBeNull();
    expect(await hasRuns()).toBe(true);
  });
});

describe('the mistakes of a Climb', () => {
  const dueDays = async () => new Set((await known()).reviews.queue.map(({ dueOn }) => dueOn));

  it('are due the day after the run started', async () => {
    await saveRun(climbOf('a', 1, 200));
    expect(await dueDays()).toEqual(new Set([201]));
    expect(await readProgress(scenario)).toMatchObject({ hasStarted: false, progress: { level: first } });
  });

  it.each(['America/Sao_Paulo', 'Asia/Tokyo'])('of an old run count in the local day when it likely started, in %s', async (zone) => {
    vi.stubEnv('TZ', zone);
    // Three answers of 3 seconds: it started 9 seconds before the end, on the 5th.
    const justAfterMidnight = new Date(2026, 0, 6, 0, 0, 5);
    await saveRun(climbOf('old', justAfterMidnight.getTime()));
    expect(await dueDays()).toEqual(new Set([calendarDay(new Date(2026, 0, 6))]));
  });
});

describe('the calendar day', () => {
  it.each(['America/Sao_Paulo', 'Asia/Tokyo', 'UTC'])('changes at the local midnight in %s', (zone) => {
    vi.stubEnv('TZ', zone);
    const night = calendarDay(new Date(2026, 0, 5, 23, 59));
    expect(calendarDay(new Date(2026, 0, 5, 0, 0))).toBe(night);
    expect(calendarDay(new Date(2026, 0, 6, 0, 0))).toBe(night + 1);
  });

  it('grows by one across the change to summer time', () => {
    vi.stubEnv('TZ', 'America/New_York');
    expect(calendarDay(new Date(2026, 2, 9))).toBe(calendarDay(new Date(2026, 2, 8)) + 1);
  });
});

describe('exporting and importing', () => {
  it('takes the progress to another device, and the second time changes nothing', async () => {
    const run = session('one', 40);
    await saveTraining(run, 1);
    await saveOffer(run, { level: first, targetTime: 2700 });
    await savePlacement(test('test', first, { [second]: 1500 }));
    await saveRun(climbOf('a', 2, 200));
    const [file, progress] = [await exported(), await known()];

    newDevice();
    // The offer is not a run.
    expect(await importRuns(file)).toEqual({ ok: true, added: 3, unchanged: 0, conflicting: [] });
    expect(await known()).toEqual(progress);
    expect(await importRuns(file)).toEqual({ ok: true, added: 0, unchanged: 3, conflicting: [] });
    expect(await known()).toEqual(progress);
    expect(await exported()).toBe(file);
  });

  it('ends the same in any order, with old files of the same devices in between', async () => {
    for (let round = 0; round < 25; round += 1) {
      const random = createRandom(`import:${round}`);
      const files: string[] = [];
      for (const device of ['a', 'b', 'c']) {
        newDevice();
        for (let i = 0; i < 3; i += 1) {
          const seed = `${round}-${device}-${i}`;
          let run: Training = start(i === 0 && round % 2 === 1 ? nearEnd : await known(), { seed, today: today + i });
          run = giveMany(run, random.int(1, 30), luck(85, seed));
          // An export in the middle has the shorter run.
          const endedAt = random.int(1, 50);
          await saveTraining(run, endedAt);
          files.push(await exported());
          run = giveMany(run, random.int(1, 30), luck(85, `${seed}-more`));
          await saveTraining(run, endedAt + 1);
          const [offer] = leaveTraining(run).result.offers;
          if (offer !== undefined) await saveOffer(run, offer);
          await saveRun(climbOf(`climb-${seed}`, random.int(1, 50), today + i));
        }
        files.push(await exported());
      }
      const ends = new Set<string>();
      for (let order = 0; order < 4; order += 1) {
        newDevice();
        const left = [...files];
        while (left.length > 0) await importRuns(left.splice(random.int(0, left.length - 1), 1)[0] ?? '');
        ends.add(`${await exported()}${JSON.stringify(await known())}`);
      }
      expect(ends.size, `round ${round}`).toBe(1);
    }
  });

  it('joins into a device that already has progress, without taking it back', async () => {
    await saveTraining(session('phone', 26), 2);
    const file = await exported();
    newDevice();
    const computer = session('computer', 12, at(third));
    await saveTraining(computer, 1);
    await importRuns(file);
    expect(await known()).toMatchObject({ level: third, counting: computer.progress.counting, mastered: [first] });
  });

  it('does not undo what came after an old file of this same device', async () => {
    await savePlacement(test('test', third));
    const file = await exported();
    const fell = giveMany(start(await known(), { seed: 'fell' }), 28, () => false);
    expect(fell.progress.level).toBe(second);
    await saveTraining(fell, 5);
    await importRuns(file);
    expect((await known()).level).toBe(second);
  });

  it.each([1, 2, 3, 4])('reads a file of format %i without the Training', async (schema) => {
    expect(await importRuns(JSON.stringify({ schema, runs: [climbOf('a', 1)] }))).toMatchObject({ ok: true, added: 1 });
    expect((await known()).reviews.queue).not.toEqual([]);
  });

  it('leaves the format as it was for who never trained', async () => {
    await saveRun(climbOf('a', 1));
    expect(await parsed()).toEqual({ schema: 6, runs: [climbOf('a', 1)] });
  });

  it.each<[string, Path, unknown]>([
    ['an unknown level', ['after', 'level'], 'add_9d'],
    ['a record', ['result', 'countsForRecord'], true],
    ['other hits than its answers', ['result', 'hits'], 1],
    ['no day', ['day'], undefined],
    ['a level that its moves do not reach', ['after', 'level'], 'mul_2d_2d'],
    ['a move from a level where the person was not', ['moves'], [{ direction: 'up', from: 'sub_1d', to: 'add_1d' }]],
    ['a time longer than a page can stay open', ['answers', 0, 'attempt', 'latencyMs'], 1e300],
    ['an unknown key', ['extra'], 1],
  ])('writes nothing when a run of the Training has %s', async (_name, path, value) => {
    await saveTraining(session('one', 7), 1);
    const { schema, training } = await parsed();
    newDevice();
    const file = { schema, runs: [climbOf('a', 1)], training: [withValue(training?.[0], path, value)] };
    expect(await importRuns(JSON.stringify(file))).toMatchObject({ ok: false, errors: [{ reason: 'invalid' }] });
    expect(await hasRuns()).toBe(false);
  });
});

describe('damaged progress', () => {
  it('stays stored, is counted, and stops neither the rest nor the runs', async () => {
    const run = session('one', 7);
    await saveTraining(run, 1);
    await saveRun(climbOf('a', 2, 200));
    const [good, progress] = [await exported(), await known()];
    await write('training', { kind: 'training', seed: 'broken' }, 'training:broken');
    expect(await readProgress(scenario)).toEqual({ progress, hasStarted: true, hasTested: false, unreadable: 1 });
    expect(await exportRuns(new Date(2026, 0, 5))).toMatchObject({ text: good, unreadable: 1 });
    expect((await readRecord(climbs))?.id).toBe('a');
    await saveTraining(session('two', 3, progress), 3);
    expect((await readProgress(scenario)).unreadable).toBe(1);
  });

  it('is treated alike in a Climb: out of the file, which another device takes, and repaired by a good copy', async () => {
    await saveRun(climbOf('a', 2, 200));
    const whole = await exported();
    await saveRun(climbOf('b', 3, 200));
    await write('runs', { id: 'a' });
    expect(await readProgress(scenario)).toMatchObject({ unreadable: 1, hasStarted: false });
    const file = await exportRuns(new Date(2026, 0, 5));
    expect(file.unreadable).toBe(1);
    expect(await importRuns(whole)).toEqual({ ok: true, added: 1, unchanged: 0, conflicting: [] });
    expect((await parsed()).runs).toEqual([climbOf('a', 2, 200), climbOf('b', 3, 200)]);
    newDevice();
    expect(await importRuns(file.text)).toMatchObject({ ok: true, added: 1 });
  });

  it('is repaired by a file with a good copy', async () => {
    const run = session('one', 7);
    await saveTraining(run, 1);
    const file = await exported();
    await write('training', 'broken', 'training:one');
    expect(await known()).toEqual(nobody);
    expect(await importRuns(file)).toMatchObject({ ok: true, added: 1 });
    expect(await readProgress(scenario)).toMatchObject({ progress: run.progress, unreadable: 0 });
  });
});

describe('a clock that goes back or ahead', () => {
  const sameSets = (progress: TrainingProgress) => ({ ...progress, mastered: progress.mastered.toSorted() });

  it('never separates one device from what the person saw', async () => {
    let back = 0;
    for (let person = 0; person < 80; person += 1) {
      newDevice();
      const random = createRandom(`clock:${person}`);
      let now = 1_800_000_000_000;
      let live = person % 2 === 0 ? nobody : nearEnd;
      for (let i = 0; i < 10; i += 1) {
        const seed = `${person}-${i}`;
        const jump = random.pick([1, 1, 1, -1, -3, 365, -365, 0]) * 86_400_000;
        if (jump < 0) back += 1;
        now += jump;
        const day = calendarDay(new Date(now));
        // Without a Training, nothing says that the person is near the end.
        if (random.int(1, 4) === 1 && (i > 0 || live === nobody)) {
          const climb = climbOf(seed, now, day);
          await saveRun(climb);
          for (const { attempt } of climb.answers) {
            const context = { today: day, inTraining: false, rules: scenario.reviews };
            live = { ...live, reviews: recordAnswer(live.reviews, attempt, context) };
          }
        } else {
          const middle = giveMany(start(live, { seed, today: day }), random.int(1, 40), luck(random.pick([50, 85, 99]), seed));
          await saveTraining(middle, now);
          const run = giveMany(middle, random.int(0, 40), luck(random.pick([50, 85, 99]), `${seed}-more`));
          // The clock can also change during the run.
          await saveTraining(run, now + random.pick([600_000, -600_000]));
          live = run.progress;
          for (const offer of leaveTraining(run).result.offers) {
            await saveOffer(run, offer);
            live = acceptOffer(live, offer);
          }
        }
        expect(sameSets(await known()), seed).toEqual(sameSets(live));
      }
    }
    expect(back).toBeGreaterThan(100);
  });

  const year = 365;
  const at0 = 1_800_000_000_000;
  const ms = (days: number) => at0 + days * 86_400_000;

  it.each(['this device', 'an imported file'])('a year ahead in %s does not hold later falls, nor a review', async (place) => {
    const wrong = giveMany(start(at(third), { seed: 'wrong', today: today + year }), 10, () => false);
    await saveTraining(wrong, ms(year));
    if (place === 'an imported file') {
      const file = await exported();
      newDevice();
      await importRuns(file);
    }
    const fell = giveMany(start(await known(), { seed: 'fell', today: today + 1 }), 28, () => false);
    expect(fell.progress.level).not.toBe(third);
    await saveTraining(fell, ms(1));
    const now = await known();
    expect(now).toEqual(fell.progress);
    expect(now.reviews.queue.find(({ skillTag }) => skillTag === third)?.dueOn).toBe(today + 2);
  });

  it('keeps the real end in the file, so a record on a tie is still of the oldest', async () => {
    await saveRun(climbOf('later', 3000));
    await saveRun(climbOf('earlier', 1000));
    expect((await readRecord(climbs))?.id).toBe('earlier');
    expect((await parsed()).runs).toEqual([{ ...climbOf('earlier', 1000), order: 3001 }, climbOf('later', 3000)]);
  });

  it('still saves after a file with the last date and order there are', async () => {
    const last = { ...climbOf('last', 8.64e15), order: Number.MAX_SAFE_INTEGER };
    expect(await importRuns(JSON.stringify({ schema: 3, runs: [last] }))).toMatchObject({ added: 1 });
    await saveTraining(session('one', 7), 1);
    const file = await exported();
    newDevice();
    expect(await importRuns(file)).toMatchObject({ ok: true, added: 2 });
  });
});

describe('the limits of the format', () => {
  it('take the longest run and the latest date that the game could write', async () => {
    const { result, answers, ...climb } = climbOf('a', 8.64e15);
    // A page left open for ten years on one question.
    const slow = answers.map((answer) => ({ ...answer, attempt: { ...answer.attempt, latencyMs: 3.2e11, firstKeyMs: 0 } }));
    await saveRun({ ...climb, result, answers: slow });
    expect(await readProgress(scenario)).toMatchObject({ unreadable: 0 });
  });

  it('still give a day to a file whose answers add up to more than any date', async () => {
    const { result, answers, ...climb } = climbOf('a', 1);
    const [answer] = answers;
    if (answer === undefined) throw new Error('No answers');
    const many = Array(3000).fill({ ...answer, attempt: { ...answer.attempt, latencyMs: 3.1e12 } });
    const file = { schema: 3, runs: [{ ...climb, result: { ...result, mistakes: 3000 }, answers: many }] };
    expect(await importRuns(JSON.stringify(file))).toMatchObject({ ok: true });
    const { queue } = (await known()).reviews;
    expect(queue.length).toBeGreaterThan(0);
    for (const { dueOn } of queue) expect(Number.isInteger(dueOn)).toBe(true);
  });

  it('refuse a target time that nobody can reach', async () => {
    const offer = { kind: 'offer', seed: 'one', level: first, targetTime: 1 };
    expect(await importRuns(JSON.stringify({ schema: 3, runs: [], training: [offer] }))).toMatchObject({ ok: false });
    expect(await importRuns(JSON.stringify({ schema: 3, runs: [], training: [{ ...offer, targetTime: 100 }] }))).toMatchObject({ ok: true });
  });

  it('take a run made with a clock that starts again in 1970, west of Greenwich', async () => {
    vi.stubEnv('TZ', 'America/Sao_Paulo');
    const day = calendarDay(new Date(3_600_000));
    const run = session('one', 7, nobody, day);
    await saveTraining(run, 3_600_000);
    await saveRun(climbOf('a', 3_600_000, day));
    expect(await readProgress(scenario)).toMatchObject({ unreadable: 0, progress: { counting: run.progress.counting } });
  });

  it('leave out a target time that is there without a value', async () => {
    const targetTimes = { [first]: 1800, [second]: undefined } as TrainingProgress['targetTimes'];
    await savePlacement(test('test', third, targetTimes));
    expect((await known()).targetTimes).toEqual({ [first]: 1800 });
  });

  it('raise the target time of a test answered in no time, as with a stopped clock', async () => {
    await savePlacement(test('test', second, { [first]: 0 }));
    expect((await known()).targetTimes).toEqual({ [first]: 100 });
  });
});

describe('a database from before the Training', () => {
  /** As version 1 of the game made it. */
  function openOld(run: unknown): Promise<IDBDatabase> {
    return new Promise((resolve, reject) => {
      const opening = indexedDB.open('carry-one', 1);
      opening.onerror = () => reject(opening.error);
      opening.onupgradeneeded = () => {
        const rules = ['scenario.id', 'scenario.version', 'scenario.fingerprint', 'engineVersion', 'total'];
        const store = opening.result.createObjectStore('runs', { keyPath: 'id' });
        store.createIndex('by_rules_and_total', rules.map((field) => `result.${field}`));
        store.add(run);
      };
      opening.onsuccess = () => resolve(opening.result);
    });
  }

  it('keeps its runs and its record, and takes the Training', async () => {
    const run = climbOf('old', 1);
    (await openOld(run)).close();
    expect(await readRecord(climbs)).toEqual(run);
    await saveTraining(session('one', 7), 2);
    expect(await parsed()).toMatchObject({ runs: [run], training: [{ kind: 'training' }] });
  });

  it('waits for a tab that still uses it, and loses nothing', async () => {
    const run = climbOf('old', 1);
    const tab = await openOld(run);
    const saving = saveTraining(session('one', 7), 2);
    const saved = vi.fn();
    void saving.then(saved);
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(saved).not.toHaveBeenCalled();
    tab.close();
    await saving;
    expect(await parsed()).toMatchObject({ runs: [run], training: [{ kind: 'training' }] });
  });
});

describe('a damaged run with more answers than the copy', () => {
  it.each(['training', 'runs'])('is not repaired in the store %s, and one with as many repairs it', async (storeName) => {
    const isClimb = storeName === 'runs';
    const store = async (hits: number) => {
      if (isClimb) await saveRun({ ...climbOf('one', 1), ...(play(climbs, 'one', (answered) => answered < hits) as EndedClimb) });
      else await saveTraining(session('one', 3 + hits), 1);
      const text = await exported();
      newDevice();
      return text;
    };
    const [short, long] = [await store(0), await store(4)];
    await readProgress(scenario);
    const { answers } = (isClimb ? play(climbs, 'one', (answered) => answered < 4) : session('one', 7));
    const damaged = { id: 'one', answers, endedAt: 'never' };
    await write(storeName, damaged, isClimb ? undefined : 'training:one');
    expect(await importRuns(short)).toMatchObject({ added: 0, conflicting: [isClimb ? 'one' : 'training:one'] });
    expect((await readProgress(scenario)).unreadable).toBe(1);
    expect(await importRuns(long)).toMatchObject({ added: 1, conflicting: [] });
    expect((await readProgress(scenario)).unreadable).toBe(0);
  });
});

describe('a storage that fails', () => {
  it('says that the page is old when a newer game made the database', async () => {
    const opening = indexedDB.open('carry-one', 99);
    await new Promise((resolve) => (opening.onsuccess = resolve));
    opening.result.close();
    await expect(readProgress(scenario)).rejects.toMatchObject({ name: 'StorageError', reason: 'outdated' });
  });

  it('says why', async () => {
    vi.stubGlobal('indexedDB', undefined);
    const failure = { name: 'StorageError', reason: 'blocked' };
    await expect(saveTraining(session('one', 1), 1)).rejects.toMatchObject(failure);
    await expect(readProgress(scenario)).rejects.toMatchObject(failure);
  });

  it('leaves no run of an import whose progress does not fit', async () => {
    await saveTraining(session('one', 7), 1);
    await saveRun(climbOf('a', 1));
    const file = await exported();
    newDevice();
    const add = IDBObjectStore.prototype.add;
    vi.spyOn(IDBObjectStore.prototype, 'add').mockImplementation(function (this: IDBObjectStore, ...given) {
      if (this.name === 'training') throw new DOMException('', 'QuotaExceededError');
      return add.apply(this, given);
    });
    await expect(importRuns(file)).rejects.toMatchObject({ reason: 'full' });
    expect(await hasRuns()).toBe(false);
  });
});

// Type check: what the engine gives must reach the format of the file.
it('stores exactly what the engine produces', () => {
  expectTypeOf<TrainingResult>().toExtend<StoredTrainingRun['result']>();
  expectTypeOf<StoredTrainingRun['result']>().toExtend<TrainingResult>();
  expectTypeOf<Training['answers']>().toExtend<StoredTrainingRun['answers']>();
  expectTypeOf<StoredTrainingRun['answers']>().toExtend<Training['answers']>();
});

describe('the numbers kept on the way', () => {
  const kept = [
    { value: 70, tool: 'places' as const },
    { value: 15, tool: 'places' as const },
  ];
  const helped = () => give(give(start(at('add_carry_2d')), true, { kept }), true);

  it('come back in order, from the device and from a file', async () => {
    const run = helped();
    await saveTraining(run, 1);
    const file = await exported();
    newDevice();
    expect(await importRuns(file)).toMatchObject({ ok: true, added: 1 });
    const [stored] = (await parsed()).training as StoredTrainingRun[];
    expect(stored?.answers[0]?.attempt.kept).toEqual(kept);
    expect(stored?.answers[1]?.attempt).not.toHaveProperty('kept');
    expect((await known()).counting).toEqual(run.progress.counting);
  });

  it('are not in a file from before them, which still opens', async () => {
    const entry = trainingEntry(give(start(nobody), true), 1);
    const old = JSON.stringify({ schema: 5, runs: [], training: [entry] });
    expect(old).not.toContain('kept');
    expect(await importRuns(old)).toMatchObject({ ok: true, added: 1 });
    expect((await known()).counting).toHaveLength(1);
  });

  it('are refused in the runs without them, and when they are not numbers', async () => {
    const climb = climbOf('a', 1);
    const [answer, ...others] = climb.answers;
    const withKept = { ...climb, answers: [{ ...answer, attempt: { ...answer?.attempt, kept } }, ...others] };
    expect(await importRuns(JSON.stringify({ schema: 6, runs: [withKept] }))).toMatchObject({ ok: false });
    const entry = JSON.stringify({ schema: 6, runs: [], training: [trainingEntry(helped(), 1)] });
    expect(await importRuns(entry.replace('"value":70', '"value":-70'))).toMatchObject({ ok: false });
    expect(await importRuns(entry.replace('"tool":"places"', '"tool":"abacus"'))).toMatchObject({ ok: false });
  });
});
