import { describe, expect, it } from 'vitest';
import climbAddSub from '../scenarios/climb-add-sub.json';
import { createRandom } from '../src/core/engine/random';
import { endBonus, hasFullSpeed, hitPoints, type Hit } from '../src/core/engine/scoring';
import type { ScenarioRules } from '../src/core/scenario/format';
import { seeds } from './samples';
import { load, withValue } from './scenarios';

const { scoring } = load([climbAddSub]);

describe('the points of a hit', () => {
  it.each([
    { points: 100, latencyMs: 3000, refMs: 9000, streak: 10, expected: 210 },
    { points: 60, latencyMs: 4500, refMs: 6000, streak: 10, expected: 105 },
    { points: 60, latencyMs: 8000, refMs: 6000, streak: 4, expected: 60 },
    { points: 120, latencyMs: 5000, refMs: 11000, streak: 25, expected: 360 },
  ])('$points points in $latencyMs of $refMs ms, streak $streak: $expected', ({ expected, ...hit }) => {
    expect(hitPoints(scoring, hit)).toBe(expected);
  });

  it.each([
    [0, true],
    [50, true],
    [50.4, true],
    [51, false],
    [100, false],
  ])('at %d%% of the reference, is at full speed: %s', (latencyMs, expected) => {
    expect(hasFullSpeed(scoring, { refMs: 100, latencyMs })).toBe(expected);
  });

  // With a reference of 100 ms, each millisecond of the line is worth one hundredth.
  it.each([
    [0, 150],
    [49, 150],
    [50, 150],
    [51, 149],
    [99, 101],
    [100, 100],
    [101, 100],
    [60_000, 100],
  ])('speed: 100 points in %i of 100 ms are %i', (latencyMs, expected) => {
    expect(hitPoints(scoring, { points: 100, refMs: 100, latencyMs, streak: 1 })).toBe(expected);
  });

  it.each([
    [1, 100],
    [4, 100],
    [5, 120],
    [9, 120],
    [10, 140],
    [24, 180],
    [25, 200],
    [26, 200],
    [1000, 200],
  ])('streak: the hit number %i in a row turns 100 points into %i', (streak, expected) => {
    expect(hitPoints(scoring, { points: 100, refMs: 100, latencyMs: 100, streak })).toBe(expected);
  });

  it.each([
    ['half of an odd reference is not a whole millisecond', { points: 100, refMs: 101, latencyMs: 52, streak: 1 }, 149],
    ['half a hundredth of speed goes up', { points: 100, refMs: 200, latencyMs: 101, streak: 1 }, 150],
    ['half a point goes up', { points: 3, refMs: 100, latencyMs: 0, streak: 1 }, 5],
    ['3 × 1.5 × 1.2 is rounded once, or it would be 6', { points: 3, refMs: 100, latencyMs: 0, streak: 5 }, 5],
    ['a fraction of a millisecond is rounded first', { points: 100, refMs: 200, latencyMs: 101.4, streak: 1 }, 150],
  ])('%s', (_name, hit, expected) => {
    expect(hitPoints(scoring, hit)).toBe(expected);
  });

  it('reads 0.29 as 29 hundredths, though 0.29 * 100 is below 29', () => {
    const rules = { ...scoring, streak: { every: 1, step: 0.29, max: 2 } };
    expect(hitPoints(rules, { points: 100, refMs: 100, latencyMs: 100, streak: 1 })).toBe(129);
  });

  it('stays exact at the ceilings of the format', () => {
    const highest = load([
      withValue(climbAddSub, ['scoring'], {
        speed: { min: 0.01, max: 100, fullAt: 0 },
        streak: { every: 1, step: 100, max: 100 },
        accuracy: [],
      }),
    ]).scoring;
    const hit = { points: 1_000_000, refMs: 3_600_000, streak: 1000 };
    expect(hitPoints(highest, { ...hit, latencyMs: 0 })).toBe(10_000_000_000);
    // Half of the way from 100 to 0.01 is 50.005, and the half goes up.
    expect(hitPoints(highest, { ...hit, latencyMs: 1_800_000 })).toBe(5_001_000_000);
    expect(hitPoints(highest, { ...hit, latencyMs: 3_600_000 })).toBe(1_000_000);
  });
});

describe('the bonus at the end of a run', () => {
  it('turns 1769 points with 28 hits and 3 mistakes into 1946', () => {
    expect(endBonus(scoring, { points: 1769, hits: 28, mistakes: 3 })).toBe(177);
    expect(1769 + endBonus(scoring, { points: 1769, hits: 28, mistakes: 3 })).toBe(1946);
  });

  it.each([
    ['no answers', 0, 0, 0],
    ['only mistakes', 0, 3, 0],
    ['just below 90%', 899, 101, 0],
    ['exactly 90%', 9, 1, 100],
    ['just below 100%', 999, 1, 100],
    ['no mistakes', 1, 0, 250],
  ])('%s: %i hits and %i mistakes add %i to 1000 points', (_name, hits, mistakes, expected) => {
    expect(endBonus(scoring, { points: 1000, hits, mistakes })).toBe(expected);
  });

  it('rounds half a point up', () => {
    expect(endBonus(scoring, { points: 5, hits: 9, mistakes: 1 })).toBe(1);
    expect(endBonus(scoring, { points: 4, hits: 9, mistakes: 1 })).toBe(0);
  });

  it('is zero in a scenario without bonuses', () => {
    expect(endBonus({ ...scoring, accuracy: [] }, { points: 1000, hits: 10, mistakes: 0 })).toBe(0);
  });

  it('stays exact with the highest bonus over a long run', () => {
    const highest = { ...scoring, accuracy: [{ from: 0, bonus: 99.99 }] };
    // 1000 hits at the ceiling of a hit, less one point: 999,899,999,999,900.01.
    expect(endBonus(highest, { points: 9_999_999_999_999, hits: 1000, mistakes: 0 })).toBe(999_899_999_999_900);
  });
});

describe('for any scenario', () => {
  /** Rules inside the format, with no multiplier below 1, and a hit near the interesting times. */
  function draw(seed: string): { rules: ScenarioRules['scoring']; hit: Hit } {
    const random = createRandom(seed);
    const min = random.int(100, 300);
    const refMs = random.int(1, 20_000);
    const { scoring: rules } = load([
      withValue(climbAddSub, ['scoring'], {
        speed: { min: min / 100, max: random.int(min, 500) / 100, fullAt: random.int(0, 99) / 100 },
        streak: { every: random.int(1, 10), step: random.int(0, 100) / 100, max: random.int(100, 500) / 100 },
        accuracy: [],
      }),
    ]);
    const hit = { points: random.int(1, 500), refMs, latencyMs: random.int(0, refMs + 10), streak: random.int(1, 60) };
    return { rules, hit };
  }

  function neverRises(values: number[]): boolean {
    return values.every((value, i) => i === 0 || value <= (values[i - 1] ?? 0));
  }

  it('a slower hit never gives more points', () => {
    for (const seed of seeds) {
      const { rules, hit } = draw(seed);
      const times = Array.from({ length: 101 }, (_, i) => Math.floor((hit.refMs * i) / 90));
      const points = times.map((latencyMs) => hitPoints(rules, { ...hit, latencyMs }));
      expect(neverRises(points), seed).toBe(true);
    }
  });

  it('a longer streak never gives fewer points', () => {
    for (const seed of seeds) {
      const { rules, hit } = draw(seed);
      const points = Array.from({ length: 80 }, (_, i) => hitPoints(rules, { ...hit, streak: i + 1 }));
      expect(neverRises(points.reverse()), seed).toBe(true);
    }
  });

  it('a hit is a whole number, never below the points of the rung', () => {
    for (const seed of seeds) {
      const { rules, hit } = draw(seed);
      const points = hitPoints(rules, hit);
      expect(Number.isSafeInteger(points), seed).toBe(true);
      expect(points, seed).toBeGreaterThanOrEqual(hit.points);
    }
  });
});
