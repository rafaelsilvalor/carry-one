import { describe, expect, it } from 'vitest';
import { createRandom } from '../src/core/engine/random';
import type { ReviewRules } from '../src/core/engine/reviews';
import type { SkillTag } from '../src/core/engine/question';
import { leaveTraining, type Training } from '../src/core/engine/training';
import { progressFrom, type PastPlacement, type PastRun, type PastTraining } from '../src/core/engine/trainingHistory';
import { acceptOffer, startOfTrack, type TargetTimeOffer, type TrainingProgress } from '../src/core/engine/trainingProgress';
import { seeds } from './samples';
import { at, give, giveMany, luck, playing, scenario, start, today, track } from './trainings';

const nobody = startOfTrack(scenario);
const [first, second, third] = track as [SkillTag, SkillTag, SkillTag, ...SkillTag[]];
/** Close to the end of the track, the only place with offers. */
const nearEnd = at(track.at(-2) as SkillTag);
const from = (runs: readonly PastRun[], offers: readonly TargetTimeOffer[] = []) => progressFrom(scenario, { runs, offers });
/** The order of these lists means nothing. */
const sorted = ({ mastered, ...others }: TrainingProgress) => ({ ...others, mastered: mastered.toSorted() });

function past(run: Training, order: number): PastTraining {
  const { startedFrom, progress, moves, answers, today: day, result } = leaveTraining(run);
  return { kind: 'training', id: run.seed, order, day, before: startedFrom, after: progress, moves, answers, offers: result.offers };
}

function placement(level: SkillTag, more: Partial<PastPlacement> = {}): PastPlacement {
  return { kind: 'placement', id: 'test', order: 0, day: today, level, targetTimes: {}, answers: [], ...more };
}

function climb(skillTag: SkillTag, isCorrect: boolean, day: number, order = day): PastRun {
  return { kind: 'climb', id: `climb-${order}`, order, day, answers: [{ attempt: { skillTag, isCorrect } }] };
}

/** Someone who trains on one device, from `progress` on, and sometimes takes the offers. */
function trainOn(name: string, sessions: number, progress: TrainingProgress, clock: () => number) {
  const random = createRandom(`life:${name}`);
  const runs: PastRun[] = [];
  const offers: TargetTimeOffer[] = [];
  let now = progress;
  for (let session = 0; session < sessions; session += 1) {
    const seed = `${name}-${session}`;
    const time = clock();
    const percent = random.pick([60, 85, 95, 100]);
    const run = giveMany(start(now, { seed, today: time }), random.int(1, 60), luck(percent, seed));
    runs.push(past(run, time));
    now = run.progress;
    for (const offer of leaveTraining(run).result.offers) {
      if (random.int(0, 1) === 0) continue;
      offers.push(offer);
      now = acceptOffer(now, offer);
    }
  }
  return { runs, offers, progress: now };
}

function clockFrom(day: number, seed: string): () => number {
  const random = createRandom(`clock:${seed}`);
  let time = day;
  // A step of its own, so two devices never share an instant here.
  return () => (time += random.int(1, 4));
}

function shuffled<T>(items: readonly T[], seed: string): T[] {
  const random = createRandom(`shuffle:${seed}`);
  const left = [...items];
  return items.flatMap(() => left.splice(random.int(0, left.length - 1), 1));
}

describe('on one device', () => {
  it('is exactly the progress that the person had, session after session', () => {
    let taken = 0;
    for (const begin of [nobody, nearEnd]) {
      for (const seed of seeds.slice(0, 60)) {
        const { runs, offers, progress } = trainOn(seed, 8, begin, clockFrom(today, seed));
        expect(sorted(from(shuffled(runs, seed), offers)), seed).toEqual(sorted(progress));
        taken += offers.length;
      }
    }
    expect(taken).toBeGreaterThan(20);
  });

  it('is the start of the track before any training', () => {
    expect(from([])).toEqual(nobody);
  });

  it('keeps a level mastered after the person moves up', () => {
    const run = giveMany(start(nobody), 40);
    expect(from([past(run, 1)]).mastered).toContain(first);
    expect(from([past(run, 1)]).level).not.toBe(first);
  });

  it('stops showing a level as mastered when a later measure says so', () => {
    const last = track.at(-1) as SkillTag;
    const good = giveMany(start(at(last), { seed: 'good' }), 40);
    const bad = giveMany(start(good.progress, { seed: 'bad' }), 10, () => false);
    expect(from([past(good, 1)]).mastered).toEqual([last]);
    expect(from([past(good, 1), past(bad, 2)]).mastered).toEqual([]);
  });

  it('does not depend on a session that is missing in the middle', () => {
    const one = giveMany(start(nobody, { seed: 'one' }), 40);
    const two = giveMany(start(one.progress, { seed: 'two' }), 3);
    expect(from([past(two, 2)])).toMatchObject({ level: two.progress.level, counting: two.progress.counting });
  });
});

describe('the mistakes of any run', () => {
  it('enter the reviews, and only the Training passes them', () => {
    const { intervals: [soon] }: ReviewRules = scenario.reviews;
    const missed = { skillTag: 'mul_2d_2d', passed: 0, hits: 0, dueOn: 10 + soon };
    const rights = [11, 12, 13, 14].map((day) => climb('mul_2d_2d', true, day));
    expect(from([climb('mul_2d_2d', false, 10), ...rights]).reviews).toEqual({ queue: [missed], firm: [] });
  });

  it('count in the order they happened, not the order they are given', () => {
    const runs = [climb(first, false, 12), climb(second, false, 11), climb(first, false, 9)];
    expect(from(runs).reviews.queue.map(({ skillTag, dueOn }) => [skillTag, dueOn])).toEqual([[second, 12], [first, 13]]);
  });

  it('of the placement test enter too, and its hits pass nothing', () => {
    const answers = [first, first, first].map((skillTag) => ({ attempt: { skillTag, isCorrect: true } }));
    const test = placement(second, { order: 50, day: 50, answers: [...answers, { attempt: { skillTag: second, isCorrect: false } }] });
    expect(from([climb(first, false, 10), test]).reviews.queue).toEqual([
      { skillTag: first, passed: 0, hits: 0, dueOn: 11 },
      { skillTag: second, passed: 0, hits: 0, dueOn: 51 },
    ]);
  });
});

describe('the placement test', () => {
  it('says where to start and in which time', () => {
    const targetTimes = { [first]: 1800, [second]: 2700 };
    expect(from([placement(third, { targetTimes })])).toEqual({ ...nobody, level: third, targetTimes });
  });

  it('never takes back what the person already trained', () => {
    const run = giveMany(start(at(third)), 5);
    expect(from([past(run, 1), placement(first, { order: 2 })])).toMatchObject({ level: third, counting: run.progress.counting });
  });
});

describe('two devices', () => {
  // The example of docs/adr/0020.
  it('keep the furthest level, what each one mastered and every answer', () => {
    let computer = start(at('add_2d_1d', { mastered: [first] }), { seed: 'computer' });
    while (computer.progress.counting.length < 12) computer = giveMany(computer, 1);
    const phone = giveMany(start(nobody, { seed: 'phone', today: today + 1 }), 26, ({ answers }) => answers.length > 0);
    expect(phone.progress).toMatchObject({ level: second, mastered: [first] });
    const both = from([past(phone, 2), past(computer, 1)]);
    expect(both).toMatchObject({ level: 'add_2d_1d', counting: computer.progress.counting });
    expect(both.reviews.queue).toEqual([{ skillTag: first, passed: 0, hits: 0, dueOn: today + 2 }]);
  });

  it('join what each one mastered', () => {
    const one = giveMany(start(at(second), { seed: 'one' }), 40);
    const two = giveMany(start(nobody, { seed: 'two' }), 26);
    const both = from([past(one, 1), past(two, 2)]);
    expect(new Set(both.mastered)).toEqual(new Set([...one.progress.mastered, first]));
    expect(one.progress.mastered).not.toContain(first);
  });

  it('believe the last measure of a level, even when it changed nothing on its device', () => {
    const last = track.at(-1) as SkillTag;
    const both = giveMany(start(at(last), { seed: 'both' }), 40).progress;
    const phone = giveMany(start(both, { seed: 'phone' }), 10, () => false);
    const computer = giveMany(start(both, { seed: 'computer' }), 10);
    expect(from([past(phone, 1), past(computer, 2)]).mastered).toEqual([last]);
    expect(from([past(computer, 1), past(phone, 2)]).mastered).toEqual([]);
  });

  // A level on the way up has no offer to say it was measured.
  it('believe the last measure of a level that the person then left', () => {
    const both = at(second, { mastered: [second] });
    const phone = giveMany(start(both, { seed: 'phone' }), 40, ({ answers }) => answers.length % 4 !== 0);
    const computer = giveMany(start(both, { seed: 'computer' }), 40);
    expect(phone.progress).toMatchObject({ level: second, mastered: [] });
    expect(computer.moves[0]).toMatchObject({ from: second });
    expect(leaveTraining(computer).result.offers).toEqual([]);
    expect(from([past(phone, 1), past(computer, 2)]).mastered).toContain(second);
    expect(from([past(computer, 1), past(phone, 2)]).mastered).not.toContain(second);
  });

  it('do not believe a few answers against the last measure of a level', () => {
    const both = at(second, { mastered: [second] });
    const phone = giveMany(start(both, { seed: 'phone' }), 40, ({ answers }) => answers.length % 4 !== 0);
    const computer = giveMany(start(both, { seed: 'computer' }), 10);
    // Still mastered on the computer, which measured nothing.
    expect(computer.progress).toMatchObject({ level: second, mastered: [second] });
    expect(computer.progress.counting.length).toBeGreaterThan(0);
    expect(from([past(phone, 1), past(computer, 2)]).mastered).not.toContain(second);
  });

  it('believe a last level mastered in a time too short to offer less', () => {
    const last = track.at(-1) as SkillTag;
    const both = at(last, { mastered: [last], targetTimes: { [last]: 100 } });
    const phone = giveMany(start(both, { seed: 'phone' }), 40, () => false);
    const quick = Array.from({ length: 20 }, () => ({ isCorrect: true, latencyMs: 90 }));
    let computer: Training = start({ ...both, counting: quick }, { seed: 'computer' });
    for (let i = 0; i < 5; i += 1) computer = give(computer, true, { latencyMs: 90 });
    expect(leaveTraining(computer).result.offers).toEqual([]);
    expect(from([past(phone, 1), past(computer, 2)]).mastered).toContain(last);
    // Without an answer in the level, a full count is only what came from before.
    const idle: PastTraining = { ...past(computer, 2), answers: [] };
    expect(from([past(phone, 1), idle]).mastered).not.toContain(last);
  });

  it('read the offers of any level that training@1 made', () => {
    const run = giveMany(start(at(third, { mastered: [first] }), { seed: 'old' }), 3);
    const lost = giveMany(start(at(first, { mastered: [first] }), { seed: 'lost' }), 40, () => false);
    const old: PastTraining = { ...past(run, 2), offers: [{ level: first, targetTime: 2700 }] };
    const accepted = [{ level: first, targetTime: 2700 }];
    expect(from([past(lost, 1), old], accepted)).toMatchObject({ mastered: [first], targetTimes: { [first]: 2700 } });
  });

  it('add up their answers in the same level', () => {
    const one = giveMany(start(nobody, { seed: 'one' }), 6);
    const two = giveMany(start(nobody, { seed: 'two' }), 7, () => false);
    expect(from([past(two, 2), past(one, 1)]).counting).toEqual([...one.progress.counting, ...two.progress.counting]);
  });

  it('follow a run that started behind and ended ahead', () => {
    const near = giveMany(start(at(second), { seed: 'near' }), 5);
    const far = giveMany(start(nobody, { seed: 'far' }), 75);
    expect(track.indexOf(far.progress.level)).toBeGreaterThan(track.indexOf(second));
    expect(from([past(near, 1), past(far, 2)])).toMatchObject({ level: far.progress.level, counting: far.progress.counting });
  });

  it('keep the shortest target time, whichever came last', () => {
    const offers = [{ level: first, targetTime: 2430 }, { level: first, targetTime: 2700 }];
    for (const order of [offers, offers.toReversed()]) {
      expect(from([placement(second, { targetTimes: { [first]: 2600 } })], order).targetTimes).toEqual({ [first]: 2430 });
    }
  });

  it('follow someone who went down, and not the level from before', () => {
    const before = giveMany(start(at(third), { seed: 'before' }), 5);
    const fell = giveMany(start(before.progress, { seed: 'fell' }), 20, () => false);
    const other = giveMany(start(nobody, { seed: 'other' }), 3);
    expect(fell.progress.level).not.toBe(third);
    expect(from([past(before, 1), past(fell, 2), past(other, 3)]).level).toBe(fell.progress.level);
  });

  it('lose no level and nothing mastered, whatever each one did', () => {
    let apart = 0;
    let taken = 0;
    for (const [i, seed] of seeds.slice(0, 160).entries()) {
      const common = trainOn(`${seed}-common`, 2, i < 80 ? nobody : nearEnd, clockFrom(today, seed));
      const [a, b] = ['a', 'b'].map((name) => trainOn(`${seed}-${name}`, 5, common.progress, clockFrom(today + 20, `${seed}-${name}`)));
      if (a === undefined || b === undefined) throw new Error('Two devices');
      const runs = [common, a, b].flatMap((device) => device.runs);
      const offers = [common, a, b].flatMap((device) => device.offers);
      const joined = from(runs, offers);
      taken += offers.length;
      const places = [a, b].map(({ progress }) => track.indexOf(progress.level));
      if (places[0] !== places[1]) apart += 1;
      const trainings = [...a.runs, ...b.runs].filter((run) => run.kind === 'training');
      const wentDown = trainings.some(({ moves }) => moves.some(({ direction }) => direction === 'down'));
      const place = track.indexOf(joined.level);
      expect(place, seed).toBeGreaterThanOrEqual(wentDown ? Math.min(...places) : Math.max(...places));
      const unmastered = trainings.flatMap(({ before, after }) => before.mastered.filter((level) => !after.mastered.includes(level)));
      const expected = [...a.progress.mastered, ...b.progress.mastered].filter((level) => !unmastered.includes(level));
      expect(joined.mastered, seed).toEqual(expect.arrayContaining(expected));
      expect(from(shuffled(runs, seed), shuffled(offers, seed)), seed).toEqual(joined);
    }
    expect(apart).toBeGreaterThan(20);
    expect(taken).toBeGreaterThan(20);
  });
});

describe('a track that changed', () => {
  const without = (...gone: SkillTag[]) => ({ ...scenario, track: scenario.track.filter(({ skill }) => !gone.includes(skill)) });
  const run = giveMany(start(nobody), 20);

  it('puts who was in a level that left it in the last one that is still there', () => {
    expect(run.progress.level).toBe(second);
    const progress = progressFrom(without(second), { runs: [past(run, 1)], offers: [] });
    expect(progress).toMatchObject({ level: first, counting: [], mastered: [first] });
    expect(playing(start(progress)).question.skillTag).toBe(first);
  });

  it('starts from the beginning when nothing of the place is left', () => {
    const history = { runs: [past(run, 1)], offers: [] };
    expect(progressFrom(without(first, second), history)).toMatchObject({ level: third, counting: [], mastered: [first] });
  });

  it('uses the last level that the test passed when the one after it left', () => {
    const test = placement(third, { targetTimes: { [first]: 1800, [second]: 2700 } });
    expect(progressFrom(without(third), { runs: [test], offers: [] }).level).toBe(second);
  });

  it('does not take back a person because of a level that left', () => {
    const far = giveMany(start(at('mul_2d_1d'), { seed: 'far' }), 3);
    expect(progressFrom(without(first), { runs: [past(far, 1), past(run, 2)], offers: [] }).level).toBe('mul_2d_1d');
  });
});
