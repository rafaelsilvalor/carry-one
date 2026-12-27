import { describe, expect, it } from 'vitest';
import type { OperationPrompt, SkillTag } from '../src/core/engine/question';
import { questionList } from '../src/core/engine/questionList';
import { sample, take } from './samples';

/** The columns that borrow from the next one: 10 for the units, 100 for the tens. */
function borrows({ left, right }: { left: number; right: number }): number[] {
  return [10, 100].filter((place) => left % place < right % place);
}

function prompts(skill: SkillTag, count: number): OperationPrompt[] {
  return take(count, questionList(skill, 'all')).map((question) => question.prompt);
}

describe('the levels of subtraction', () => {
  it.each<[SkillTag, number[], number]>([
    ['sub_1d', [1, 2], 1],
    ['sub_2d_1d', [2], 1],
    ['sub_3d_1d', [3], 1],
    ['sub_no_borrow_2d', [2], 2],
    ['sub_borrow_2d', [2], 2],
    ['sub_3d_2d', [3], 2],
    ['sub_no_borrow_3d', [3], 3],
    ['sub_borrow_round', [3], 3],
    ['sub_borrow_3d', [3], 3],
  ])('%s takes from numbers of %j digits a number of %i', (skill, leftDigits, rightDigits) => {
    for (const { skillTag, prompt, answerSpec } of sample(skill)) {
      expect(skillTag).toBe(skill);
      expect(prompt.operator).toBe('subtract');
      expect(leftDigits).toContain(String(prompt.left).length);
      expect(String(prompt.right)).toHaveLength(rightDigits);
      expect(prompt.right).toBeGreaterThan(0);
      expect(answerSpec.value).toBeGreaterThan(0);
      expect(answerSpec.value + prompt.right).toBe(prompt.left);
    }
  });

  it.each<SkillTag>(['sub_no_borrow_2d', 'sub_no_borrow_3d'])('%s never borrows', (skill) => {
    expect(sample(skill).filter(({ prompt }) => borrows(prompt).length > 0)).toEqual([]);
  });

  it.each<SkillTag>(['sub_borrow_2d', 'sub_borrow_3d', 'sub_borrow_round'])('%s always borrows', (skill) => {
    expect(sample(skill).filter(({ prompt }) => borrows(prompt).length === 0)).toEqual([]);
  });

  it('sub_borrow_round starts from whole hundreds', () => {
    const starts = new Set(sample('sub_borrow_round').map(({ prompt }) => prompt.left));
    expect([...starts].sort()).toEqual([200, 300, 400, 500, 600, 700, 800, 900]);
  });

  it('sub_1d undoes a sum of one digit: every pair up to 18 - 9', () => {
    const results = sample('sub_1d');
    expect(results.every(({ answerSpec }) => answerSpec.value <= 9)).toBe(true);
    expect(new Set(results.map(({ prompt }) => `${prompt.left}-${prompt.right}`)).size).toBe(81);
  });

  it('never repeats a question right after itself', () => {
    const shown = prompts('sub_1d', 5000).map((prompt) => JSON.stringify(prompt));
    expect(shown.filter((prompt, i) => prompt === shown[i - 1])).toEqual([]);
  });
});

// Once it is known which columns borrow and which leave zero, each column is drawn on its own.
// So a level reaches every subtraction when it reaches every such set, and every pair of digits
// in every column with every set of borrows.
describe('every subtraction up to three digits has a level', () => {
  function traits(prompt: { left: number; right: number }): string[] {
    const places = [1, 10, 100];
    const digit = (value: number, place: number) => Math.floor(value / place) % 10;
    const zeros = places.filter((place) => digit(prompt.left - prompt.right, place) === 0);
    const borrowing = `borrows ${borrows(prompt).join()}`;
    return [
      `zeros ${zeros.join()} ${borrowing}`,
      ...places.map((place) => `${place}: ${digit(prompt.left, place)}-${digit(prompt.right, place)} ${borrowing}`),
    ];
  }

  it.each<[number, number, SkillTag[]]>([
    [1, 1, ['sub_1d']],
    [2, 1, ['sub_2d_1d']],
    [3, 1, ['sub_3d_1d']],
    [2, 2, ['sub_no_borrow_2d', 'sub_borrow_2d']],
    [3, 2, ['sub_3d_2d']],
    [3, 3, ['sub_no_borrow_3d', 'sub_borrow_3d']],
  ])('%i digits minus %i', (leftDigits, rightDigits, skills) => {
    const possible = new Set<string>();
    for (let left = 10 ** (leftDigits - 1); left < 10 ** leftDigits; left += 1) {
      for (let right = 10 ** (rightDigits - 1); right < Math.min(left, 10 ** rightDigits); right += 1) {
        for (const trait of traits({ left, right })) possible.add(trait);
      }
    }
    const reached = new Set(skills.flatMap((skill) => prompts(skill, 30_000).flatMap(traits)));
    expect([...possible].filter((trait) => !reached.has(trait))).toEqual([]);
  });

  it('the two levels of 2 digits reach all the 4005 pairs, each in one level', () => {
    const [without, withBorrow] = (['sub_no_borrow_2d', 'sub_borrow_2d'] as const).map(
      (skill) => new Set(prompts(skill, 100_000).map(({ left, right }) => `${left}-${right}`)),
    );
    expect((without?.size ?? 0) + (withBorrow?.size ?? 0)).toBe(4005);
    expect(new Set([...(without ?? []), ...(withBorrow ?? [])]).size).toBe(4005);
  });
});
