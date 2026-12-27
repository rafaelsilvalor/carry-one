import { describe, expect, it } from 'vitest';
import type { SkillTag } from '../src/core/engine/question';
import { questionList } from '../src/core/engine/questionList';
import { sample, take } from './samples';

type Level = Extract<SkillTag, `mul_table_${string}`>;

/** How many products each level has, as docs/game-rules.md says. */
const levels: [Level, number][] = [
  ['mul_table_2_5', 48],
  ['mul_table_6_9', 16],
  ['mul_table_10_12', 57],
];

const factors = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
const products = factors.flatMap((left) => factors.map((right) => ({ left, right })));

/** The definition again: 10 or more goes to the last level, and then 5 or less to the first. */
function levelOf({ left, right }: { left: number; right: number }): Level {
  if (left >= 10 || right >= 10) return 'mul_table_10_12';
  return left <= 5 || right <= 5 ? 'mul_table_2_5' : 'mul_table_6_9';
}

describe('the multiplication tables', () => {
  it.each(levels)('%s only multiplies numbers of its level', (skill) => {
    for (const { skillTag, prompt, answerSpec } of sample(skill)) {
      expect(skillTag).toBe(skill);
      expect(prompt.operator).toBe('multiply');
      expect(factors).toContain(prompt.left);
      expect(factors).toContain(prompt.right);
      expect(levelOf(prompt)).toBe(skill);
      const groups = Array<number>(prompt.left).fill(prompt.right);
      expect(answerSpec.value).toBe(groups.reduce((sum, group) => sum + group, 0));
    }
  });

  // Every product in both orders: 4 × 7 and 7 × 4 are two of them.
  it.each(levels)('%s reaches all its %i products', (skill, count) => {
    const text = ({ left, right }: { left: number; right: number }) => `${left}×${right}`;
    const possible = products.filter((product) => levelOf(product) === skill).map(text);
    expect(possible).toHaveLength(count);
    const reached = new Set(take(count * 20, questionList(skill, 'all')).map(({ prompt }) => text(prompt)));
    expect([...reached].sort()).toEqual(possible.sort());
  });
});
