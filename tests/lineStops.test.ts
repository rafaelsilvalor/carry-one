import { describe, expect, it } from 'vitest';
import { lineJumps, lineStops, spread, stopGap } from '../src/ui/run/lineStops';
import { questionOf } from './written';

const kept = (...values: number[]) => values.map((value, id) => ({ id, place: id, value }));
const stopsOf = (skill: Parameters<typeof questionOf>[0], written: string, ...values: number[]) =>
  lineStops(questionOf(skill, written).prompt, kept(...values)).map(({ value, id }) => (id === null ? `${value}` : `[${value}]`));

describe('the stops of the line', () => {
  it('has only the numbers of the question and the kept ones, from the smallest', () => {
    expect(stopsOf('sub_borrow_3d', '503 − 487')).toEqual(['487', '503']);
    expect(stopsOf('sub_borrow_3d', '503 − 487', 500)).toEqual(['487', '[500]', '503']);
    expect(stopsOf('add_carry_2d', '47 + 38', 85, 77)).toEqual(['47', '[77]', '[85]']);
  });

  it('starts from zero where the question has nowhere to start from', () => {
    expect(stopsOf('div_exact_2d_1d', '84 ÷ 6', 60)).toEqual(['0', '[60]', '84']);
    expect(stopsOf('mul_2d_1d', '15 × 6', 30, 60)).toEqual(['0', '[30]', '[60]']);
    expect(stopsOf('chain_3step', '8 × 7 + 12 − 57', 56, 68)).toEqual(['0', '[56]', '[68]']);
  });

  it('keeps a wrong number and a repeated one, and says nothing about them', () => {
    expect(stopsOf('add_carry_2d', '47 + 38', 9, 77, 77)).toEqual(['[9]', '47', '[77]', '[77]']);
  });
});

describe('the jumps of the line', () => {
  const jumpsOf = (skill: Parameters<typeof questionOf>[0], written: string, ...values: number[]) => {
    const { prompt } = questionOf(skill, written);
    return lineJumps(prompt, lineStops(prompt, kept(...values))).map(([from, to]) => `${from.value} ${to.value}`);
  };

  it('are the ones the person made, in that order', () => {
    expect(jumpsOf('add_carry_2d', '47 + 38')).toEqual([]);
    expect(jumpsOf('add_carry_2d', '47 + 38', 77, 85)).toEqual(['47 77', '77 85']);
    expect(jumpsOf('chain_3step', '8 × 7 + 12 − 57', 56, 68, 11)).toEqual(['0 56', '56 68', '68 11']);
    expect(jumpsOf('div_exact_2d_1d', '84 ÷ 6', 60, 84)).toEqual(['0 60', '60 84']);
  });

  it('start from either number of a subtraction, and never go through the other', () => {
    expect(jumpsOf('sub_2d_1d', '52 − 7', 50, 45)).toEqual(['52 50', '50 45']);
    expect(jumpsOf('sub_borrow_3d', '503 − 487', 490, 500)).toEqual(['487 490', '490 500']);
  });
});

describe('where each stop is', () => {
  it('follows the distance between the numbers', () => {
    expect(spread([0, 60, 100])).toEqual([0, 0.6, 1]);
  });

  it('leaves room for every number, from side to side, however near they are', () => {
    for (const values of [[487, 500, 503], [0, 1, 2, 3, 4, 9999], [0, 9995, 9996, 9997, 9998, 9999], [7, 7, 7, 7, 7, 7], [0, 0, 5000, 5001, 5002, 9999]]) {
      const places = spread(values);
      places.forEach((place, i) => {
        expect(place).toBeGreaterThanOrEqual(-1e-9);
        expect(place).toBeLessThanOrEqual(1 + 1e-9);
        if (i > 0) expect(place - (places[i - 1] ?? 0)).toBeGreaterThanOrEqual(stopGap - 1e-9);
      });
    }
  });

  it('is the start with a single number', () => expect(spread([47])).toEqual([0]));
});
