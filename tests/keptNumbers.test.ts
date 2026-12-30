import { describe, expect, it } from 'vitest';
import type { SkillTag } from '../src/core/engine/question';
import { noReviews, recordAnswer } from '../src/core/engine/reviews';
import { slotsOf } from '../src/core/engine/tools';
import { leaveTraining, type Training } from '../src/core/engine/training';
import { progressFrom, type PastTraining } from '../src/core/engine/trainingHistory';
import { recordInTraining } from '../src/core/engine/trainingProgress';
import type { KeptNumber } from '../src/core/telemetry/attempt';
import { at, give, playing, scenario, start, today } from './trainings';
import { questionOf } from './written';

const level: SkillTag = 'add_carry_2d';
const kept: KeptNumber[] = [
  { value: 70, tool: 'places' },
  { value: 15, tool: 'places' },
];
const due = (skillTag: SkillTag, dueOn = today, hits = 0) => ({ skillTag, passed: 0, hits, dueOn });

describe('the places to keep numbers', () => {
  it.each<[SkillTag, string, number]>([
    ['add_carry_2d', '47 + 38', 2],
    ['add_carry_3d', '356 + 278', 3],
    ['add_3d_1d', '6 + 478', 3],
    ['mul_2d_1d', '6 × 34', 2],
    ['div_exact_3d_1d', '318 ÷ 6', 3],
    ['chain_3step', '8 × 7 − 19 + 6', 2],
    ['sub_1d', '10 − 8', 2],
    // A place for each digit of the numbers that are seen, not of the answer.
    ['add_1d', '7 + 5', 0],
    ['mul_table_6_9', '7 × 8', 0],
    ['chain_3step', '8 × 7 − 9 + 6', 0],
  ])('%s, %s: %i', (skillTag, written, slots) => {
    expect(slotsOf('places', questionOf(skillTag, written).prompt)).toBe(slots);
  });
});

describe('an answer with kept numbers', () => {
  const run = start(at(level));

  it('stores them in order, and a direct one stores nothing', () => {
    expect(give(run, true, { kept }).answers[0]?.attempt.kept).toEqual(kept);
    expect(give(run, true, { kept: [] }).answers[0]?.attempt).not.toHaveProperty('kept');
    expect(give(run, true).answers[0]?.attempt).not.toHaveProperty('kept');
  });

  it('gives the points and the streak of a direct one', () => {
    const helped = give(run, true, { kept });
    const direct = give(run, true);
    expect(helped).toMatchObject({ points: direct.points, streak: 1 });
    expect(helped.points).toBeGreaterThan(0);
  });
});

describe('the mastery', () => {
  const attempt = (isCorrect: boolean, given?: KeptNumber[]) => ({ skillTag: level, isCorrect, latencyMs: 1000, kept: given });
  const hits = (count: number) => Array.from({ length: count }, () => ({ isCorrect: true, latencyMs: 1000 }));
  const misses = (count: number) => Array.from({ length: count }, () => ({ isCorrect: false, latencyMs: 1000 }));

  it('does not count it, right or wrong', () => {
    const before = at(level, { counting: hits(5) });
    for (const isCorrect of [true, false]) {
      expect(recordInTraining(scenario, before, attempt(isCorrect, kept), today)).toMatchObject({
        progress: { level, counting: hits(5) },
        move: null,
        measured: null,
      });
    }
  });

  it('neither rises nor falls with it, and does with the direct one that comes next', () => {
    const almostUp = at(level, { counting: hits(19) });
    const helped = recordInTraining(scenario, almostUp, attempt(true, kept), today);
    expect(helped.move).toBeNull();
    expect(recordInTraining(scenario, helped.progress, attempt(true), today).move).toMatchObject({ direction: 'up', from: level });

    const almostDown = at(level, { counting: [...hits(13), ...misses(6)] });
    const missed = recordInTraining(scenario, almostDown, attempt(false, kept), today);
    expect(missed.move).toBeNull();
    expect(recordInTraining(scenario, missed.progress, attempt(false), today).move).toMatchObject({ direction: 'down', from: level });
  });
});

describe('the reviews', () => {
  const context = { today, inTraining: true, rules: scenario.reviews };

  it('receive its mistake as any other', () => {
    const missed = recordAnswer(noReviews, { skillTag: level, isCorrect: false, kept }, context);
    expect(missed).toEqual(recordAnswer(noReviews, { skillTag: level, isCorrect: false }, context));
    expect(missed.queue).toHaveLength(1);
  });

  it('are only passed by direct hits', () => {
    const reviews = { queue: [due(level, today, 2)], firm: [] };
    expect(recordAnswer(reviews, { skillTag: level, isCorrect: true, kept }, context)).toEqual(reviews);
    expect(recordAnswer(reviews, { skillTag: level, isCorrect: true }, context).queue).toMatchObject([{ passed: 1, hits: 0 }]);
  });

  it('take turns when the person always keeps numbers, so one level does not hide the others', () => {
    const queue = [due('add_2d_1d', today - 5), due('add_no_carry_2d', today - 3), due('sub_2d_1d')];
    let run: Training = start(at('add_carry_3d', { reviews: { queue, firm: [] } }));
    for (let i = 0; i < 20; i += 1) run = give(playing(run), true, { kept });
    const reviewed = run.answers.filter(({ part }) => part === 'recentMistakes').map(({ question }) => question.skillTag);
    expect(reviewed).toEqual(['add_2d_1d', 'add_no_carry_2d', 'sub_2d_1d', 'add_2d_1d', 'add_no_carry_2d', 'sub_2d_1d']);
    expect(run.progress.reviews.queue).toEqual(queue);
  });
});

describe('the progress worked out from the runs', () => {
  function past(run: Training, order: number): PastTraining {
    const { startedFrom, progress, moves, answers, today: day, result } = leaveTraining(run);
    return { kind: 'training', id: run.seed, order, day, before: startedFrom, after: progress, moves, answers, offers: result.offers };
  }

  it('is the one the person had', () => {
    let run: Training = start(at(level));
    for (let i = 0; i < 30; i += 1) run = give(playing(run), i % 4 !== 0, i % 3 === 0 ? { kept } : {});
    expect(run.progress.counting.length).toBeGreaterThan(5);
    expect(progressFrom(scenario, { runs: [past(run, 1)], offers: [] })).toEqual(run.progress);
  });

  it('does not count them when it joins two devices', () => {
    const one = give(give(start(at(level), { seed: 'one' }), true), true);
    // The same level, from a device that did not know the first run.
    let two: Training = start(at(level), { seed: 'two' });
    while (two.answers.filter(({ attempt }) => attempt.skillTag === level).length < 4) two = give(playing(two), true, { kept });
    const direct = one.progress.counting;
    expect(direct.length).toBeGreaterThan(0);
    expect(progressFrom(scenario, { runs: [past(one, 1), past(two, 2)], offers: [] }).counting).toEqual(direct);
  });

  it('does not take them for a new measure of a mastered level', () => {
    const last: SkillTag = 'mul_2d_2d';
    const full = Array.from({ length: 20 }, () => ({ isCorrect: true, latencyMs: 1000 }));
    const mastered = at(last, { counting: full, mastered: [last] });
    let helped: Training = start(mastered, { seed: 'helped' });
    while (!helped.answers.some(({ attempt }) => attempt.skillTag === last)) helped = give(playing(helped), true, { kept });
    // Another device knew it as mastered and lost it before this run.
    let lost: Training = start(mastered, { seed: 'lost' });
    while (lost.progress.mastered.includes(last)) lost = give(playing(lost), false);
    expect(progressFrom(scenario, { runs: [past(lost, 1), past(helped, 2)], offers: [] }).mastered).toEqual([]);
  });
});
