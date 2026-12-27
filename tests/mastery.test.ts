import { describe, expect, expectTypeOf, it } from 'vitest';
import { checkMastery, type LevelAnswer, type MasteryRules, type PossibleMoves } from '../src/core/engine/mastery';
import { createRandom } from '../src/core/engine/random';
import { seeds } from './samples';

/** The numbers of docs/game-rules.md. */
const rules: MasteryRules = {
  window: 20,
  up: { hitsInTime: 18 },
  down: { hitsBelow: 14 },
  mastered: { from: 0.9, targetTimeCut: 0.1 },
};
const targetTime = 9000;
const anywhere: PossibleMoves = { up: true, down: true };

const times = (count: number, isCorrect: boolean, latencyMs: number): LevelAnswer[] =>
  Array.from({ length: count }, () => ({ isCorrect, latencyMs }));
const inTime = (count: number): LevelAnswer[] => times(count, true, 8000);
const late = (count: number): LevelAnswer[] => times(count, true, 9001);
const wrong = (count: number): LevelAnswer[] => times(count, false, 1000);

const check = (...answers: LevelAnswer[][]) => checkMastery(rules, targetTime, answers.flat(), anywhere);

describe('the mastery of a level', () => {
  it('is the part of the last 20 answers that is correct and in time', () => {
    expect(check(inTime(15), late(3), wrong(2)).mastery).toBe(0.75);
  });

  it('forgets what came before the last 20', () => {
    expect(check(wrong(30), inTime(20)).mastery).toBe(1);
    expect(check(inTime(30), late(20)).mastery).toBe(0);
  });

  it('does not exist before 20 answers', () => {
    expect(check().mastery).toBeNull();
    expect(check(inTime(19)).mastery).toBeNull();
  });

  // The same rounding as the points: a fraction of a millisecond is rounded first.
  it.each([
    [8999, 1],
    [9000, 1],
    [9000.4, 1],
    [9000.5, 0],
    [9001, 0],
  ])('with a target of 9000 ms, hits in %d ms give %d', (latencyMs, expected) => {
    expect(check(times(20, true, latencyMs)).mastery).toBe(expected);
  });

  it('accepts the same time as a target with a fraction', () => {
    for (const time of [8999.4, 8999.6]) {
      expect(checkMastery(rules, time, times(20, true, time), anywhere).mastery, String(time)).toBe(1);
    }
  });
});

describe('moving to another level', () => {
  it.each([
    ['18 hits in time', [inTime(18), wrong(2)], 'up'],
    ['17 hits in time and 3 late ones', [inTime(17), late(3)], null],
    ['20 late hits', [late(20)], null],
    ['14 hits, all late', [late(14), wrong(6)], null],
    ['13 hits, all late', [late(13), wrong(7)], 'down'],
    ['13 hits, all in time', [inTime(13), wrong(7)], 'down'],
    ['14 hits, all in time', [inTime(14), wrong(6)], null],
  ])('%s', (_name, answers, expected) => {
    expect(check(...answers).move).toBe(expected);
  });

  it('waits for 20 answers, both ways', () => {
    expect(check(inTime(19)).move).toBeNull();
    expect(check(wrong(19)).move).toBeNull();
    expect(check(inTime(20)).move).toBe('up');
    expect(check(wrong(20)).move).toBe('down');
  });

  it('starts the count again after a move', () => {
    for (const answers of [inTime(20), wrong(20)]) {
      const { counting } = check(answers);
      expect(counting).toEqual([]);
      expect(check([...counting], inTime(19)).move).toBeNull();
      expect(check([...counting], inTime(20)).move).toBe('up');
    }
  });

  it('stays at the end of the track, and keeps the last 20', () => {
    const last = checkMastery(rules, targetTime, [...wrong(9), ...inTime(20)], { up: false, down: true });
    expect(last).toMatchObject({ move: null, isMastered: true, counting: inTime(20) });
    const first = checkMastery(rules, targetTime, [...inTime(9), ...wrong(20)], { up: true, down: false });
    expect(first).toMatchObject({ move: null, counting: wrong(20) });
  });

  it('keeps the last 20 while there is no move', () => {
    expect(check(wrong(5)).counting).toEqual(wrong(5));
    expect(check(wrong(9), late(20)).counting).toEqual(late(20));
  });
});

describe('a mastered level', () => {
  it('starts at 90%, and suggests a target time 10% shorter', () => {
    expect(check(inTime(18), late(2))).toMatchObject({ mastery: 0.9, isMastered: true, suggestedTargetTime: 8100 });
  });

  it('is not reached with 85%, nor before 20 answers', () => {
    const not = { isMastered: false, suggestedTargetTime: null };
    expect(check(inTime(17), late(3))).toMatchObject(not);
    expect(check(inTime(19))).toMatchObject(not);
  });

  it('suggests a whole number of milliseconds, with the half going up', () => {
    // 90% of 1005 is 904.5, and of 1001 is 900.9.
    expect(checkMastery(rules, 1005, times(20, true, 1), anywhere).suggestedTargetTime).toBe(905);
    // 45% of 510 is 229.5, but 510 * (1 - 0.55) is a little less.
    const deep = { ...rules, mastered: { from: 0.9, targetTimeCut: 0.55 } };
    expect(checkMastery(deep, 510, times(20, true, 1), anywhere).suggestedTargetTime).toBe(230);
    expect(checkMastery(rules, 1001, times(20, true, 1), anywhere).suggestedTargetTime).toBe(901);
  });

  it('is judged by the target time of now, also for older answers', () => {
    const answers = [...inTime(17), ...times(3, true, 8500)];
    expect(checkMastery(rules, 9000, answers, anywhere).isMastered).toBe(true);
    expect(checkMastery(rules, 8100, answers, anywhere).isMastered).toBe(false);
  });
});

it('takes every number from the rules', () => {
  const other: MasteryRules = {
    window: 4,
    up: { hitsInTime: 4 },
    down: { hitsBelow: 2 },
    mastered: { from: 0.75, targetTimeCut: 0.29 },
  };
  const of = (...answers: LevelAnswer[][]) => checkMastery(other, targetTime, answers.flat(), anywhere);
  expect(of(inTime(3))).toMatchObject({ mastery: null, move: null });
  expect(of(inTime(4)).move).toBe('up');
  expect(of(inTime(3), wrong(1))).toMatchObject({ move: null, isMastered: true, suggestedTargetTime: 6390 });
  expect(of(inTime(2), wrong(2))).toMatchObject({ move: null, isMastered: false });
  expect(of(inTime(1), wrong(3)).move).toBe('down');
});

describe('for any answers', () => {
  function draw(seed: string): LevelAnswer[] {
    const random = createRandom(seed);
    // Out of ten, so that some seeds rise, some fall and some stay.
    const [skill, speed] = [random.int(5, 10), random.int(5, 10)];
    return Array.from({ length: random.int(20, 60) }, () => ({
      isCorrect: random.int(1, 10) <= skill,
      latencyMs: random.int(1, 10) <= speed ? random.int(1, 9000) : random.int(9001, 20_000),
    }));
  }

  it('the seeds reach every outcome', () => {
    const moves = seeds.map((seed) => check(draw(seed)).move);
    for (const move of ['up', 'down', null]) expect(moves.filter((m) => m === move).length).toBeGreaterThan(20);
  });

  it('the order of the last 20 does not matter', () => {
    for (const seed of seeds) {
      const last = draw(seed).slice(-20);
      const { mastery, move } = check(last);
      expect(check(last.toReversed()), seed).toMatchObject({ mastery, move });
    }
  });

  it('a slower hit never raises the mastery, and never makes the level fall', () => {
    for (const seed of seeds) {
      const answers = draw(seed);
      const slower = answers.map((given) => ({ ...given, latencyMs: given.latencyMs + 5000 }));
      const [before, after] = [check(answers), check(slower)];
      expect(after.mastery, seed).toBeLessThanOrEqual(before.mastery ?? 0);
      expect(after.move === 'down', seed).toBe(before.move === 'down');
    }
  });

  it('keeping only what still counts gives the same as keeping everything since the last move', () => {
    for (const seed of seeds) {
      let everything: LevelAnswer[] = [];
      let counting: readonly LevelAnswer[] = [];
      for (const given of [...draw(seed), ...draw(`${seed}-more`)]) {
        everything = [...everything, given];
        const whole = check(everything);
        const kept = check([...counting, given]);
        expect(kept, seed).toEqual(whole);
        if (kept.move !== null) {
          expect(everything.length, seed).toBeGreaterThanOrEqual(20);
          everything = [];
        }
        counting = kept.counting;
      }
    }
  });
});

// A type check: it fails in `npm run typecheck`, not while the tests run.
it('knows nothing about points', () => {
  expectTypeOf<keyof LevelAnswer>().toEqualTypeOf<'isCorrect' | 'latencyMs'>();
  expectTypeOf(checkMastery).parameters.toEqualTypeOf<[MasteryRules, number, readonly LevelAnswer[], PossibleMoves]>();
});
