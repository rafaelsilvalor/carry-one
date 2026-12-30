import { describe, expect, it } from 'vitest';
import { climbSeconds, constants, floatingAt, swayAt } from '../src/ui/water/constants';
import { creditBag, credits, type Credit } from '../src/ui/credits/credits';
import { motionText, paces, readMotionText } from '../src/ui/water/motion';

describe('the constants in the water', () => {
  /** How many times it goes from one side to the other in one climb. */
  const crossings = (symbol: string) => {
    const constant = constants.find((one) => one.symbol === symbol);
    if (constant === undefined) throw new Error('Unknown');
    const sides = Array.from({ length: 10_001 }, (_, i) => Math.sign(swayAt(constant, (i + 0.5) / 10_001)));
    return sides.filter((side, i) => i > 0 && side !== sides[i - 1]).length;
  };

  it('swing as many times as their value: two crossings each', () => {
    expect(crossings('π')).toBe(6);
    expect(crossings('τ')).toBe(12);
    expect(crossings('φ')).toBe(3);
    expect(crossings('γ')).toBe(1);
  });

  it('turn i by quarters, and never swing it', () => {
    const i = Array.from({ length: 3000 }, (_, second) => floatingAt(second / 4, 9)).flat().filter(({ constant }) => constant.symbol === 'i');
    expect(i.length).toBeGreaterThan(0);
    for (const { sway, breath } of i) expect([sway, breath]).toEqual([0, 0]);
    // It rests most of the time, always on a quarter.
    const resting = i.filter(({ turn }) => Math.abs(Math.round(turn / (Math.PI / 2)) - turn / (Math.PI / 2)) < 1e-9);
    expect(resting.length / i.length).toBeGreaterThan(0.7);
  });

  it('never jump while they climb', () => {
    for (let frame = 0; frame < climbSeconds * 60; frame++) {
      const [now, next] = [floatingAt(frame / 60, 9), floatingAt((frame + 1) / 60, 9)];
      now.forEach((one, lane) => {
        const after = next[lane];
        if (after === undefined || after.climb !== one.climb) return;
        expect(after.constant).toBe(one.constant);
        expect(after.height).toBeGreaterThan(one.height);
        expect(Math.abs(after.sway - one.sway)).toBeLessThan(0.05);
        expect(Math.abs(after.turn - one.turn)).toBeLessThan(0.25);
      });
    }
  });
});

describe('the credits', () => {
  it('come all once before any comes again, and never twice in a row', () => {
    const draw = creditBag();
    const drawn = Array.from({ length: credits.length * 200 }, draw);
    for (let start = 0; start < drawn.length; start += credits.length) {
      expect(new Set(drawn.slice(start, start + credits.length)).size).toBe(credits.length);
    }
    expect(drawn.some((credit, i) => credit === drawn[i - 1])).toBe(false);
  });

  it('repeat the only one there is', () => {
    const one = credits[0] as Credit;
    const draw = creditBag([one]);
    expect([draw(), draw()]).toEqual([one, one]);
  });

  it('only point to safe addresses', () => {
    for (const { address } of credits) expect(new URL(address).protocol).toBe('https:');
  });
});

describe('the choice of motion', () => {
  it('comes back as it was saved', () => {
    for (const pace of paces) {
      for (const waterInQuestions of [true, false]) {
        for (const constantsInQuestions of [true, false]) {
          const motion = { pace, waterInQuestions, constantsInQuestions };
          expect(readMotionText(motionText(motion), true)).toEqual(motion);
        }
      }
    }
  });

  it.each([null, '', 'fast water'])('starts full, or still for who asks the device for less motion, with %j saved', (saved) => {
    expect(readMotionText(saved, false).pace).toBe('full');
    expect(readMotionText(saved, true).pace).toBe('still');
  });
});
