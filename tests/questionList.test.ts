import { describe, expect, it } from 'vitest';
import type { AdditionSkill } from '../src/core/engine/addition';
import type { Question } from '../src/core/engine/question';
import { engineVersion, questionList } from '../src/core/engine/questionList';

/** The seed is the whole input, so each property runs over hundreds of them. */
const seeds = Array.from({ length: 300 }, (_, i) => `seed-${i}`);

function take(count: number, list: Iterator<Question, never>): Question[] {
  return Array.from({ length: count }, () => list.next().value);
}

/** The questions of a skill over every seed. */
function sample(skill: AdditionSkill): Question[] {
  return seeds.flatMap((seed) => take(10, questionList(skill, seed)));
}

function digitSum(value: number): number {
  return [...String(value)].reduce((sum, digit) => sum + Number(digit), 0);
}

/** Each "carry the one" takes 10 from a column and puts 1 in the next, so the digits lose 9. */
function carries({ prompt: { left, right }, answerSpec: { value } }: Question): number {
  return (digitSum(left) + digitSum(right) - digitSum(value)) / 9;
}

describe('questionList', () => {
  it('gives the same list for the same seed', () => {
    expect(take(50, questionList('add_1d', 'ana'))).toEqual(take(50, questionList('add_1d', 'ana')));
  });

  it('gives another list for another seed', () => {
    expect(take(50, questionList('add_1d', 'ana'))).not.toEqual(take(50, questionList('add_1d', 'bia')));
  });

  it('never repeats a question right after itself', () => {
    for (const seed of seeds) {
      const shown = take(20, questionList('add_1d', seed)).map((question) => JSON.stringify(question.prompt));
      expect(shown.filter((prompt, i) => prompt === shown[i - 1]), `seed ${seed}`).toEqual([]);
    }
  });
});

describe('the levels of addition', () => {
  it.each<[AdditionSkill, number, number]>([
    ['add_1d', 1, 1],
    ['add_2d_1d', 2, 1],
    ['add_no_carry_2d', 2, 2],
    ['add_carry_2d', 2, 2],
    ['add_no_carry_3d', 3, 3],
    ['add_carry_3d', 3, 3],
  ])('%s adds numbers of %i and %i digits', (skill, leftDigits, rightDigits) => {
    for (const { skillTag, prompt, answerSpec } of sample(skill)) {
      expect(skillTag).toBe(skill);
      expect(prompt.operator).toBe('add');
      expect(String(prompt.left)).toHaveLength(leftDigits);
      expect(String(prompt.right)).toHaveLength(rightDigits);
      expect(prompt.right).toBeGreaterThan(0);
      expect(answerSpec.value - prompt.left).toBe(prompt.right);
    }
  });

  it.each<AdditionSkill>(['add_no_carry_2d', 'add_no_carry_3d'])('%s never carries', (skill) => {
    expect(sample(skill).filter((question) => carries(question) !== 0)).toEqual([]);
  });

  it.each<AdditionSkill>(['add_carry_2d', 'add_carry_3d'])('%s always carries', (skill) => {
    expect(sample(skill).filter((question) => carries(question) === 0)).toEqual([]);
  });

  // docs/adr/0005: no sum is left out, 72 + 65 included.
  it('the two levels of 2 digits reach all the 8100 pairs, each in one level', () => {
    const [without, withCarry] = (['add_no_carry_2d', 'add_carry_2d'] as const).map(
      (skill) => new Set(take(150_000, questionList(skill, 'all')).map(({ prompt }) => `${prompt.left}+${prompt.right}`)),
    );
    expect(without?.size).toBe(1980);
    expect(withCarry?.size).toBe(6120);
    expect(new Set([...(without ?? []), ...(withCarry ?? [])]).size).toBe(8100);
  });

  it('add_carry_3d carries from every combination of columns', () => {
    const places = sample('add_carry_3d').map(({ prompt: { left, right } }) =>
      [10, 100, 1000].filter((place) => (left % place) + (right % place) >= place).join(' '),
    );
    expect(new Set(places)).toEqual(new Set(['10', '100', '1000', '10 100', '10 1000', '100 1000', '10 100 1000']));
  });

  it('add_1d reaches every pair of digits', () => {
    expect(new Set(sample('add_1d').map(({ prompt }) => `${prompt.left}+${prompt.right}`)).size).toBe(81);
  });
});

// Records keep the engine version. If a list below changes, raise `engineVersion` and update both.
describe('the lists of engine version 1', () => {
  it('is the current version', () => {
    expect(engineVersion).toBe(1);
  });

  it.each<[AdditionSkill, string]>([
    ['add_1d', '1 + 3 = 4, 1 + 9 = 10, 2 + 7 = 9, 3 + 8 = 11'],
    ['add_2d_1d', '81 + 6 = 87, 94 + 8 = 102, 19 + 9 = 28, 32 + 9 = 41'],
    ['add_no_carry_2d', '51 + 47 = 98, 64 + 21 = 85, 10 + 16 = 26, 47 + 20 = 67'],
    ['add_carry_2d', '48 + 74 = 122, 36 + 48 = 84, 16 + 28 = 44, 45 + 25 = 70'],
    ['add_no_carry_3d', '214 + 115 = 329, 513 + 362 = 875, 263 + 504 = 767, 374 + 205 = 579'],
    ['add_carry_3d', '909 + 171 = 1080, 377 + 803 = 1180, 398 + 443 = 841, 888 + 496 = 1384'],
  ])('%s starts with %s', (skill, expected) => {
    const shown = take(4, questionList(skill, 'carry-one')).map(
      ({ prompt, answerSpec }) => `${prompt.left} + ${prompt.right} = ${answerSpec.value}`,
    );
    expect(shown.join(', ')).toBe(expected);
  });
});
