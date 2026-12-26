import { describe, expect, it } from 'vitest';
import climbAddSub from '../scenarios/climb-add-sub.json';
import { leave, startClimb, type Climb } from '../src/core/engine/climb';
import type { ClimbResult } from '../src/core/engine/climbResult';
import { hit, miss, play } from './climbs';
import { load, withValue } from './scenarios';

const scenario = load([climbAddSub]);

function withRungs(...rungs: { skills: string[]; points: number; refMs: number }[]) {
  return load([withValue(climbAddSub, ['rungs'], rungs)]);
}

function resultOf(run: Climb): ClimbResult {
  if (run.state === 'playing') throw new Error('The run has not ended');
  return run.result;
}

type Step = [move: typeof hit, latencyMs: number];

function playSteps(run: Climb, steps: readonly Step[]): Climb {
  return steps.reduce((current, [move, latencyMs]) => move(current, latencyMs), run);
}

describe('the result of a run', () => {
  // Worked by hand with the formula of docs/game-rules.md.
  it('adds up two rungs, one mistake and the bonus', () => {
    const two = withRungs(
      { skills: ['add_1d'], points: 20, refMs: 3000 },
      { skills: ['sub_2d_1d'], points: 100, refMs: 4000 },
    );
    const run = playSteps(startClimb(two, 'ana'), [
      [hit, 1500], // 20 × 1.5 = 30
      [hit, 3000], // 20 × 1 = 20
      [miss, 4000],
      [hit, 2250], // 20 × 1.25 = 25
      [hit, 6000], // 20 × 1 = 20
      [hit, 3000], // 20 × 1 = 20, and up
      [hit, 2000], // 100 × 1.5 = 150
      [hit, 3000], // 100 × 1.25 × 1.2 = 150, the 5th in a row
      [hit, 4000], // 100 × 1 × 1.2 = 120
      [hit, 2000], // 100 × 1.5 × 1.2 = 180
      [hit, 5000], // 100 × 1 × 1.2 = 120
    ]);
    expect(run.answers.map(({ points }) => points)).toEqual([30, 20, 0, 25, 20, 20, 150, 150, 120, 180, 120]);
    expect(resultOf(run)).toEqual({
      scenario: { id: 'climb-add-sub', version: 1, fingerprint: two.fingerprint },
      engineVersion: 1,
      seed: 'ana',
      outcome: 'top',
      countsForRecord: true,
      points: 835,
      bonus: 84, // 10 of 11 is above 90%: 10% of 835, with the half going up.
      total: 919,
      hits: 10,
      mistakes: 1,
      accuracy: 10 / 11,
      medianMs: 3000,
      bestStreak: 8,
      rung: 2,
      weakPoint: 'add_1d',
    } satisfies ClimbResult);
  });

  it('counts for a record at the top and at the last mistake, not when leaving', () => {
    expect(resultOf(play(scenario, 'ana', () => true)).countsForRecord).toBe(true);
    expect(resultOf(play(scenario, 'ana', () => false)).countsForRecord).toBe(true);
    expect(leave(hit(startClimb(scenario, 'ana'))).result.countsForRecord).toBe(false);
  });

  it('has nothing to measure without answers', () => {
    expect(leave(startClimb(scenario, 'ana')).result).toMatchObject({
      points: 0,
      bonus: 0,
      total: 0,
      hits: 0,
      mistakes: 0,
      accuracy: null,
      medianMs: null,
      bestStreak: 0,
      rung: 1,
      weakPoint: null,
    });
  });

  it('takes the middle of the two central times, mistakes included', () => {
    const steps: Step[] = [[hit, 9000], [miss, 1000], [hit, 2001], [hit, 3000]];
    // 2500.5 goes up.
    expect(leave(playSteps(startClimb(scenario, 'ana'), steps)).result.medianMs).toBe(2501);
  });

  it('keeps the best streak, not the last one', () => {
    const steps: Step[] = [[hit, 1], [hit, 1], [hit, 1], [miss, 1], [hit, 1]];
    expect(leave(playSteps(startClimb(scenario, 'ana'), steps)).result.bestStreak).toBe(3);
  });
});

describe('the weak point', () => {
  const three = withRungs(
    { skills: ['add_1d'], points: 1, refMs: 1000 },
    { skills: ['sub_1d'], points: 1, refMs: 10_000 },
    { skills: ['add_1d'], points: 1, refMs: 4000 },
  );
  const times = (count: number, move: typeof hit, latencyMs: number): Step[] =>
    Array.from({ length: count }, () => [move, latencyMs]);
  const weakPoint = (steps: Step[]): ClimbResult['weakPoint'] =>
    leave(playSteps(startClimb(three, 'ana'), steps)).result.weakPoint;

  it('is the level with the lowest accuracy, however fast', () => {
    expect(weakPoint([...times(5, hit, 5000), [miss, 1], ...times(5, hit, 1)])).toBe('sub_1d');
  });

  it('on a tie is the slowest against the reference time of its rung', () => {
    // 2 s is twice the reference of the first rung, and 5 s is half of the second.
    expect(weakPoint([...times(5, hit, 2000), ...times(5, hit, 5000)])).toBe('add_1d');
    expect(weakPoint([...times(5, hit, 400), ...times(5, hit, 5000)])).toBe('sub_1d');
  });

  it('counts a level in two rungs once, each time against its own reference', () => {
    // add_1d: 6 of 7 with the mistake in the third rung. sub_1d: 5 of 6.
    const steps = [...times(5, hit, 1), [miss, 1] as Step, ...times(5, hit, 1), [miss, 1] as Step, ...times(1, hit, 1)];
    expect(weakPoint(steps)).toBe('sub_1d');
    // The typical add_1d takes 0.8 of its reference: five of 0.8 and four of 0.2. sub_1d takes 0.6.
    expect(weakPoint([...times(5, hit, 800), ...times(5, hit, 6000), ...times(4, hit, 800)])).toBe('add_1d');
  });

  it('is the only level answered when there is only one', () => {
    expect(weakPoint([[hit, 1]])).toBe('add_1d');
  });
});
