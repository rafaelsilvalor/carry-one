import { describe, expect, it } from 'vitest';
import type { SkillTag } from '../src/core/engine/question';
import { questionList } from '../src/core/engine/questionList';
import { sample, take } from './samples';

type Pair = { left: number; right: number };

const upTo99 = Array.from({ length: 99 }, (_, i) => i + 1);
const pairs = upTo99.flatMap((left) => upTo99.map((right) => ({ left, right })));

const hasTwoDigits = (value: number) => value >= 10;
/** 1 away from a multiple of ten: 49 and 21, and also 11 and 99. */
const isNearTen = (value: number) => (value - 1) % 10 === 0 || (value + 1) % 10 === 0;

/** The definitions of docs/game-rules.md again, with how many products each one has. */
const levels: [SkillTag, number, (pair: Pair) => boolean][] = [
  ['mul_2d_1d', 1440, ({ left, right }) => hasTwoDigits(left) !== hasTwoDigits(right) && Math.min(left, right) > 1],
  [
    'mul_near_base_2d',
    2916,
    ({ left, right }) => hasTwoDigits(left) && hasTwoDigits(right) && (isNearTen(left) || isNearTen(right)),
  ],
  ['mul_2d_2d', 8100, ({ left, right }) => hasTwoDigits(left) && hasTwoDigits(right)],
];

describe('the levels of multiplication', () => {
  it.each(levels)('%s only gives products of its level', (skill, _, fits) => {
    for (const { skillTag, prompt, answerSpec } of sample(skill)) {
      expect(skillTag).toBe(skill);
      expect(prompt.operator).toBe('multiply');
      expect(fits(prompt), `${prompt.left} × ${prompt.right}`).toBe(true);
      expect(answerSpec.value).toBeGreaterThan(0);
      expect(answerSpec.value % prompt.left).toBe(0);
      expect(answerSpec.value / prompt.left).toBe(prompt.right);
    }
  });

  // Both orders count: 34 × 6 and 6 × 34 are two of them.
  it.each(levels)('%s reaches all its %i products', (skill, count, fits) => {
    const text = ({ left, right }: Pair) => `${left}×${right}`;
    const possible = pairs.filter(fits).map(text);
    expect(possible).toHaveLength(count);
    const reached = new Set(take(count * 20, questionList(skill, 'all')).map(({ prompt }) => text(prompt)));
    expect([...reached].sort()).toEqual(possible.sort());
  });
});
