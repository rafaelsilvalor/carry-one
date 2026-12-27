import { describe, expect, it } from 'vitest';
import type { SkillTag } from '../src/core/engine/question';
import { questionList } from '../src/core/engine/questionList';
import { sample, take } from './samples';

type Level = Extract<SkillTag, `div_${string}`>;
interface Division {
  left: number;
  right: number;
}

/** How many divisions each level has, as docs/game-rules.md says. */
const levels: [Level, number][] = [
  ['div_table', 121],
  ['div_exact_2d_1d', 106],
  ['div_exact_3d_1d', 1645],
];

const isBetween = (value: number, min: number, max: number) => value >= min && value <= max;

/** The definitions again, over the two numbers on the screen. */
const fits: Record<Level, (division: Division) => boolean> = {
  div_table: ({ left, right }) => left % right === 0 && isBetween(right, 2, 12) && isBetween(left / right, 2, 12),
  div_exact_2d_1d: ({ left, right }) =>
    left % right === 0 && isBetween(left, 10, 99) && isBetween(right, 2, 9) && left / right >= 10,
  div_exact_3d_1d: ({ left, right }) => left % right === 0 && isBetween(left, 100, 999) && isBetween(right, 2, 9),
};

describe('the levels of division', () => {
  it.each(levels)('%s only gives exact divisions of its level', (skill) => {
    for (const { skillTag, prompt, answerSpec } of sample(skill)) {
      expect(skillTag).toBe(skill);
      expect(prompt.operator).toBe('divide');
      expect(prompt).toSatisfy(fits[skill]);
      expect(Number.isInteger(answerSpec.value)).toBe(true);
      expect(answerSpec.value).toBeGreaterThan(1);
      expect(answerSpec.value * prompt.right).toBe(prompt.left);
    }
  });

  it.each(levels)('%s reaches all its %i divisions', (skill, count) => {
    const possible: string[] = [];
    for (let left = 1; left <= 999; left += 1) {
      for (let right = 1; right <= left; right += 1) {
        if (fits[skill]({ left, right })) possible.push(`${left}÷${right}`);
      }
    }
    expect(possible).toHaveLength(count);
    const drawn = take(count * 20, questionList(skill, 'all'));
    const reached = new Set(drawn.map(({ prompt }) => `${prompt.left}÷${prompt.right}`));
    expect([...reached].sort()).toEqual(possible.sort());
  });

  // docs/adr/0015
  it.each<[string, Division, Level[]]>([
    ['56 ÷ 8', { left: 56, right: 8 }, ['div_table']],
    ['84 ÷ 6', { left: 84, right: 6 }, ['div_exact_2d_1d']],
    ['318 ÷ 6', { left: 318, right: 6 }, ['div_exact_3d_1d']],
    ['72 ÷ 6', { left: 72, right: 6 }, ['div_table', 'div_exact_2d_1d']],
    ['72 ÷ 12', { left: 72, right: 12 }, ['div_table']],
    ['108 ÷ 9', { left: 108, right: 9 }, ['div_table', 'div_exact_3d_1d']],
  ])('%s is in the levels that docs/game-rules.md says', (_name, { left, right }, expected) => {
    const reaching = levels.filter(([skill, count]) =>
      take(count * 20, questionList(skill, 'all')).some(({ prompt }) => prompt.left === left && prompt.right === right),
    );
    expect(reaching.map(([skill]) => skill)).toEqual(expected);
  });
});
