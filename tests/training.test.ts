import { describe, expect, it } from 'vitest';
import trainingFile from '../scenarios/training.json';
import type { SkillTag } from '../src/core/engine/question';
import { createRandom } from '../src/core/engine/random';
import { answerTraining, leaveTraining, startTraining, type AnsweredInTraining } from '../src/core/engine/training';
import { acceptOffer, startOfTrack } from '../src/core/engine/trainingProgress';
import { seeds } from './samples';
import { loadTraining, withValue } from './scenarios';
import { at, ended, give, giveMany, luck, playing, scenario, start, today, track } from './trainings';

const middle: SkillTag = 'add_carry_2d';
const next: SkillTag = 'sub_borrow_2d';
const before: SkillTag = 'mul_table_6_9';
const last: SkillTag = 'mul_2d_2d';

const due = (skillTag: SkillTag, dueOn = today, hits = 0) => ({ skillTag, passed: 0, hits, dueOn });

function countParts(answers: readonly AnsweredInTraining[]) {
  const count = (part: AnsweredInTraining['part']) => answers.filter((given) => given.part === part).length;
  return { weakPoint: count('weakPoint'), recentMistakes: count('recentMistakes'), warmUp: count('warmUp') };
}

describe('the mix', () => {
  // Enough reviews for the whole run, so no part ever lacks a question.
  const queue = track.filter((skill) => skill !== middle).map((skill) => due(skill));
  const rich = at(middle, { reviews: { queue, firm: [] } });

  it('has 6 of the weak point, 3 of recent mistakes and 1 of warm-up in every 10', () => {
    for (const seed of seeds) {
      const { answers } = giveMany(start(rich, { seed }), 30);
      for (const from of [0, 10, 20]) {
        expect(countParts(answers.slice(from, from + 10)), seed).toEqual({ weakPoint: 6, recentMistakes: 3, warmUp: 1 });
      }
    }
  });

  it('does not come in the same order in every block', () => {
    const orders = seeds.flatMap((seed) => {
      const parts = giveMany(start(rich, { seed }), 20).answers.map(({ part }) => part);
      return [parts.slice(0, 10).join(), parts.slice(10).join()];
    });
    // There are 840 orders.
    expect(new Set(orders).size).toBeGreaterThan(250);
  });

  it('is close to 60, 30 and 10% for who only has the mistakes of the run', () => {
    const all = seeds.flatMap((seed) => giveMany(start(at(middle), { seed }), 80, luck(80, seed)).answers);
    const { recentMistakes, warmUp } = countParts(all);
    expect(warmUp / all.length).toBeCloseTo(0.1, 5);
    // The rest of the 30% found nothing waiting, and went to the level of the person.
    expect(recentMistakes / all.length).toBeGreaterThan(0.12);
    expect(recentMistakes / all.length).toBeLessThan(0.2);
  });

  it('asks each part from where it should', () => {
    for (const seed of seeds.slice(0, 100)) {
      let run = start(rich, { seed });
      for (let i = 0; i < 40; i += 1) {
        const level = track.indexOf(run.progress.level);
        const asked = track.indexOf(run.question.skillTag);
        if (run.part === 'weakPoint') expect(asked).toBe(level);
        if (run.part === 'warmUp') expect(asked).toBeLessThan(level);
        run = playing(give(run, true));
      }
    }
  });

  it('warms up with every level already passed', () => {
    const { answers } = giveMany(start(at('sub_2d_1d')), 400, () => false);
    // Every answer is wrong, so the person falls to the first level, one at a time.
    expect(new Set(answers.filter(({ part }) => part === 'warmUp').map(({ question }) => question.skillTag)).size).toBeGreaterThan(1);
    const warmUps = seeds.flatMap((seed) => giveMany(start(at('sub_2d_1d'), { seed }), 10).answers).filter(({ part }) => part === 'warmUp');
    expect(new Set(warmUps.map(({ question }) => question.skillTag))).toEqual(new Set(track.slice(0, 5)));
  });

  it('warms up with different levels in the same run', () => {
    // 8 right in every 10 of the level neither rises nor falls.
    const { answers, progress } = giveMany(start(at(middle)), 100, ({ answers: given }) => {
      const ofLevel = given.filter(({ question }) => question.skillTag === middle).length;
      return ofLevel % 5 !== 0;
    });
    expect(progress.level).toBe(middle);
    const warmUps = answers.filter(({ part }) => part === 'warmUp').map(({ question }) => question.skillTag);
    expect(warmUps).toHaveLength(10);
    expect(new Set(warmUps).size).toBeGreaterThan(3);
  });

  it('gives the place to the level of the person when there is nothing to warm up or to return', () => {
    const { answers } = giveMany(start(startOfTrack(scenario)), 19);
    expect(answers.map(({ part, question }) => [part, question.skillTag])).toEqual(
      Array.from({ length: 19 }, () => ['weakPoint', 'add_1d']),
    );
  });

  it('follows other numbers', () => {
    const only = loadTraining(withValue(trainingFile, ['mix'], { weakPoint: 1, recentMistakes: 0, warmUp: 3 }));
    const run = giveMany(startTraining(only, { seed: 'seed-1', today, progress: rich }), 40);
    expect(countParts(run.answers)).toEqual({ weakPoint: 10, recentMistakes: 0, warmUp: 30 });
  });
});

describe('recent mistakes', () => {
  /** The levels asked as recent mistakes, in order. */
  const returned = (answers: readonly AnsweredInTraining[]) =>
    answers.filter(({ part }) => part === 'recentMistakes').map(({ question }) => question.skillTag);

  it('bring the missed level back in the same run, within two blocks', () => {
    for (const seed of seeds) {
      const { answers } = giveMany(start(at(middle), { seed }), 21, ({ answers: given }) => given.length > 0);
      expect(returned(answers), seed).toEqual([answers[0]?.question.skillTag]);
    }
  });

  it('come back with other numbers, not even swapped', () => {
    for (const level of track) {
      for (const seed of seeds.slice(0, 40)) {
        const { answers } = giveMany(start(at(level), { seed }), 40, luck(50, seed));
        answers.forEach(({ question }, i) => {
          const earlier = answers.slice(0, i);
          expect(question.prompt).not.toEqual(earlier.at(-1)?.question.prompt);
          const missed = earlier.findLast(
            ({ attempt }) => attempt.skillTag === question.skillTag && !attempt.isCorrect,
          );
          expect(question.answerSpec.value).not.toBe(missed?.question.answerSpec.value);
        });
      }
    }
  });

  it('put the mistakes of the run before the reviews, and the longest overdue review first', () => {
    const queue = [due('sub_1d', today), due('add_2d_1d', today - 5), due('div_table', today + 1)];
    for (const seed of seeds.slice(0, 100)) {
      const progress = at(middle, { reviews: { queue, firm: [] } });
      const { answers } = giveMany(start(progress, { seed }), 50, ({ answers: given }) => given.length > 0);
      const [first, ...reviews] = returned(answers);
      expect(first).toBe(answers[0]?.question.skillTag);
      // Warm-ups of the same level can give some of the three hits. Nothing brings the one of tomorrow.
      expect(reviews).not.toContain('div_table');
      expect(reviews).toEqual(reviews.toSorted((a, b) => ['add_2d_1d', 'sub_1d'].indexOf(a) - ['add_2d_1d', 'sub_1d'].indexOf(b)));
      expect(reviews[0]).toBe('add_2d_1d');
    }
  });

  it('bring back the oldest mistake first, even if that level was missed again meanwhile', () => {
    let reached = 0;
    for (const seed of seeds) {
      const { answers } = giveMany(start(at(middle), { seed }), 18, () => false);
      const until = answers.findIndex(({ part }) => part === 'recentMistakes');
      const missed = answers.slice(0, until).map(({ question }) => question.skillTag);
      const [oldest] = missed;
      const another = missed.findIndex((skill) => skill !== oldest);
      if (another < 0 || !missed.slice(another).includes(oldest as SkillTag)) continue;
      reached += 1;
      expect(answers[until]?.question.skillTag, seed).toBe(oldest);
    }
    expect(reached).toBeGreaterThan(20);
  });

  it('keep a level that was missed again on its return', () => {
    const { answers } = giveMany(start(at(middle)), 60, ({ part, answers: given }) => given.length > 0 && part !== 'recentMistakes');
    expect(new Set(returned(answers))).toEqual(new Set([answers[0]?.question.skillTag]));
    expect(returned(answers)).toHaveLength(countParts(answers).recentMistakes);
    expect(returned(answers).length).toBeGreaterThan(10);
  });

  it('are the levels of the person even when they are ahead in the track', () => {
    const { answers } = giveMany(start(at('add_1d', { reviews: { queue: [due(last)], firm: [] } })), 10);
    expect(returned(answers)).toEqual([last, last, last]);
  });

  it('leave out a review of a level that is not in the track', () => {
    const short = loadTraining(withValue(trainingFile, ['track'], trainingFile.track.slice(0, 5)));
    const progress = at('add_1d', { reviews: { queue: [due(last)], firm: [] } });
    const { answers } = giveMany(startTraining(short, { seed: 'seed-1', today, progress }), 15);
    expect(returned(answers)).toEqual([]);
  });

  it('move the reviews on: three hits pass, and a mistake sends the level to tomorrow', () => {
    const reviews = { queue: [due('add_1d', today, 2)], firm: ['sub_1d' as const] };
    const passed = giveMany(start(at('add_1d', { reviews })), 1).progress.reviews;
    expect(passed).toEqual({ queue: [{ skillTag: 'add_1d', passed: 1, hits: 0, dueOn: today + 3 }], firm: ['sub_1d'] });
    const missed = giveMany(start(at('sub_1d', { reviews: { queue: [], firm: ['sub_1d'] } })), 30, ({ question }) => question.skillTag !== 'sub_1d');
    expect(missed.progress.reviews).toMatchObject({ queue: [{ skillTag: 'sub_1d', dueOn: today + 1 }], firm: [] });
  });
});

describe('the level of the person', () => {
  const recorded = (count: number, isCorrect: boolean, latencyMs = 1000) =>
    Array.from({ length: count }, () => ({ isCorrect, latencyMs }));

  it('goes up with 18 of the last 20 in time, and the count starts again there', () => {
    const run = start(at(middle, { counting: [...recorded(2, false), ...recorded(17, true)] }));
    const { progress, moves } = giveMany(run, 1, () => true);
    // The first question of this seed is of the weak point.
    expect(run.part).toBe('weakPoint');
    expect(progress).toMatchObject({ level: next, counting: [], mastered: [middle] });
    expect(moves).toEqual([{ direction: 'up', from: middle, to: next }]);
  });

  it('goes down with fewer than 14 right, and the count starts again there', () => {
    const run = giveMany(start(at(middle, { counting: [...recorded(6, false), ...recorded(13, true)] })), 1, () => false);
    expect(run.progress).toMatchObject({ level: before, counting: [], mastered: [] });
    expect(run.moves).toEqual([{ direction: 'down', from: middle, to: before }]);
  });

  it('never leaves the ends of the track', () => {
    expect(giveMany(start(at('add_1d')), 60, () => false)).toMatchObject({ progress: { level: 'add_1d' }, moves: [] });
    const top = giveMany(start(at(last)), 60);
    expect(top).toMatchObject({ progress: { level: last, mastered: [last] }, moves: [] });
    expect(top.progress.counting).toHaveLength(20);
  });

  it('is judged by the personal time, and by the reference time without one', () => {
    const counting = recorded(19, true, 5000);
    const slow = (targetTimes = {}) => give(start(at(middle, { counting, targetTimes })), true, { latencyMs: 5000 });
    expect(slow().progress.level).toBe(next);
    expect(slow({ [middle]: 4999 }).progress.level).toBe(middle);
    expect(slow({ [middle]: 5000 }).progress.level).toBe(next);
  });

  // Counts again from the answers alone, with the numbers of docs/game-rules.md.
  it('is the same as counting by hand, in any run', () => {
    const seen = new Set<string>();
    for (const seed of seeds) {
      const random = createRandom(seed);
      const from = random.int(0, track.length - 1);
      const run = giveMany(start(at(track[from] ?? 'add_1d'), { seed }), 100, luck(random.int(50, 100), seed));
      let level = from;
      let window: boolean[] = [];
      for (const { question, attempt } of run.answers) {
        if (question.skillTag !== track[level]) continue;
        window = [...window, attempt.isCorrect].slice(-20);
        const hits = window.filter(Boolean).length;
        const step = window.length < 20 ? 0 : hits >= 18 && level < 26 ? 1 : hits < 14 && level > 0 ? -1 : 0;
        if (step === 0) continue;
        level += step;
        window = [];
        seen.add(String(step));
      }
      expect(track.indexOf(run.progress.level), seed).toBe(level);
      expect(run.progress.counting.map(({ isCorrect }) => isCorrect)).toEqual(window);
    }
    expect(seen.size).toBe(2);
  });

  it('goes on being mastered until it is measured again', () => {
    const back = at(middle, { mastered: [middle] });
    const played = giveMany(start(back), 10, () => false);
    expect(played.progress).toMatchObject({ level: middle, mastered: [middle] });
    expect(giveMany(played, 25, () => false).progress.mastered).toEqual([]);
  });

  it('must be in the track', () => {
    const short = loadTraining(withValue(trainingFile, ['track'], trainingFile.track.slice(0, 5)));
    expect(() => startTraining(short, { seed: 's', today, progress: at(last) })).toThrow(/no level mul_2d_2d/);
  });
});

describe('the offer of a shorter target time', () => {
  const almost = Array.from({ length: 19 }, () => ({ isCorrect: true, latencyMs: 1000 }));

  it('is for the last level, and is worth from then on', () => {
    const run = leaveTraining(giveMany(start(at(last, { counting: almost })), 1));
    expect(run.result.offers).toEqual([{ level: last, targetTime: 22_500 }]);
    expect(run.progress.targetTimes).toEqual({});
    const [offer] = run.result.offers;
    if (offer === undefined) throw new Error('No offer');
    const accepted = acceptOffer(run.progress, offer);
    expect(accepted).toEqual({ ...run.progress, targetTimes: { [last]: 22_500 } });
    const again = leaveTraining(giveMany(start({ ...accepted, counting: almost }), 1));
    expect(again.result.offers).toEqual([{ level: last, targetTime: 20_250 }]);
  });

  it('comes at most once in a run in the last level', () => {
    const run = leaveTraining(giveMany(start(at(last)), 80));
    expect(run.result.offers).toEqual([{ level: last, targetTime: 22_500 }]);
  });

  it('needs the last level to be still mastered at the end, and an answer in this run', () => {
    const mastered = giveMany(start(at(last)), 40);
    expect(leaveTraining(giveMany(mastered, 15, () => false)).result.offers).toEqual([]);
    expect(leaveTraining(start(at(last, { counting: [...almost, ...almost], mastered: [last] }))).result.offers).toEqual([]);
  });

  it('never comes for another level, though each one is mastered on the way up', () => {
    for (const level of track.slice(0, -1)) {
      const { result, moves, progress } = leaveTraining(giveMany(start(at(level, { counting: almost })), 1));
      expect(moves.map(({ from }) => from)).toEqual([level]);
      expect(progress.mastered).toEqual([level]);
      expect(result.offers).toEqual([]);
    }
  });

  it('is never the same time again', () => {
    const run = giveMany(start(at(last, { targetTimes: { [last]: 4 } })), 60, () => true);
    const quick = give(start(at(last, { targetTimes: { [last]: 4 }, counting: almost.map((a) => ({ ...a, latencyMs: 1 })) })), true, { latencyMs: 1 });
    expect(run.offers).toEqual([]);
    expect(quick.progress.mastered).toEqual([last]);
    expect(leaveTraining(quick).result.offers).toEqual([]);
  });
});

describe('the end of a run', () => {
  it('is the first answer given at 10 minutes or later, and that answer counts', () => {
    const run = playing(give(start(at(middle)), true, { elapsedMs: 599_999 }));
    const over = ended(give(run, true, { elapsedMs: 600_000 }));
    expect(over.result).toMatchObject({ outcome: 'time', hits: 2 });
    expect(over.progress.counting).toHaveLength(2);
    expect(ended(give(run, true, { elapsedMs: 900_000 })).answers).toHaveLength(2);
  });

  it('comes on leaving, and keeps the progress', () => {
    const run = giveMany(start(at(middle)), 5);
    const left = leaveTraining(run);
    expect(left).toMatchObject({ state: 'ended', progress: run.progress, result: { outcome: 'left', hits: 5 } });
    expect(leaveTraining(left)).toBe(left);
    expect(leaveTraining(run, scenario.durationMs - 1).result.outcome).toBe('left');
    // The time was over, and only the open question is left out.
    expect(leaveTraining(run, scenario.durationMs)).toMatchObject({ progress: run.progress, result: { outcome: 'time', hits: 5 } });
    expect(answerTraining(left, { typed: '1', latencyMs: 1, firstKeyMs: 1, inputSource: 'physical_keyboard', elapsedMs: 1 })).toBe(left);
  });

  it('is never worth a record', () => {
    expect(ended(give(start(at(middle)), true, { elapsedMs: 600_000 })).result.countsForRecord).toBe(false);
    expect(leaveTraining(start(at(middle))).result).toMatchObject({ countsForRecord: false, accuracy: null, total: 0 });
  });

  it('has the points and the streak of the rules', () => {
    // add_1d is worth 20, in half of the reference time: 30 each, and 36 in the 5th hit in a row.
    const run = giveMany(start(startOfTrack(scenario)), 5);
    expect(run).toMatchObject({ points: 156, streak: 5 });
    // 25% more without mistakes.
    expect(leaveTraining(run).result).toMatchObject({ points: 156, bonus: 39, total: 195, bestStreak: 5, medianMs: 1000 });
    expect(give(run, false)).toMatchObject({ points: 156, streak: 0 });
  });

  it('uses the reference time for the points even with a personal one', () => {
    const points = (targetTimes = {}) => give(start(at('add_1d', { targetTimes })), true, { latencyMs: 1500 }).points;
    expect(points({ add_1d: 100 })).toBe(points());
  });
});

describe('a run is plain data', () => {
  it('has the same questions with the same seed and history, and stored progress is enough', () => {
    for (const seed of seeds.slice(0, 100)) {
      const play = (progress = at(middle)) => giveMany(start(progress, { seed }), 60, luck(75, seed));
      const once = play();
      expect(play(JSON.parse(JSON.stringify(at(middle)))), seed).toEqual(once);
      const resumed = JSON.parse(JSON.stringify(once)) as typeof once;
      expect(resumed).toEqual(once);
      expect(give(resumed, true)).toEqual(give(once, true));
    }
  });

  it('has other questions with another seed', () => {
    const prompts = seeds.map((seed) => JSON.stringify(giveMany(start(at(middle), { seed }), 5).answers.map(({ question }) => question)));
    expect(new Set(prompts).size).toBe(seeds.length);
  });

  it('draws the questions of a run evenly', () => {
    const counts = new Map<string, number>();
    for (const seed of seeds) {
      for (const { question } of giveMany(start(startOfTrack(scenario), { seed }), 19).answers) {
        const prompt = JSON.stringify(question.prompt);
        counts.set(prompt, (counts.get(prompt) ?? 0) + 1);
      }
    }
    // The 81 sums of two digits, about 70 times each.
    expect(counts.size).toBe(81);
    expect(Math.min(...counts.values())).toBeGreaterThan(35);
    expect(Math.max(...counts.values())).toBeLessThan(105);
  });

  it('changes nothing in the run it receives, and ignores an answer with nothing typed', () => {
    const run = start(at(middle, { targetTimes: { [middle]: 3000 } }));
    const copy = structuredClone(run);
    give(run, false);
    expect(run).toEqual(copy);
    expect(give(run, true, { typed: '' })).toBe(run);
  });
});
