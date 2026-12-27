import { describe, expect, it } from 'vitest';
import type { AdditionSkill } from '../src/core/engine/addition';
import type { SkillTag } from '../src/core/engine/question';
import { engineVersion, questionList } from '../src/core/engine/questionList';
import { sample, seeds, take, takeAny, type OperationQuestion } from './samples';

function digitSum(value: number): number {
  return [...String(value)].reduce((sum, digit) => sum + Number(digit), 0);
}

/** Each "carry the one" takes 10 from a column and puts 1 in the next, so the digits lose 9. */
function carries({ prompt: { left, right }, answerSpec: { value } }: OperationQuestion): number {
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

  it.each<[AdditionSkill, number, number]>([
    ['add_2d_1d', 2, 1],
    ['add_3d_1d', 3, 1],
    ['add_3d_2d', 3, 2],
  ])('%s adds a number of %i digits and one of %i, in either order', (skill, longer, shorter) => {
    const orders = new Set<string>();
    for (const { skillTag, prompt, answerSpec } of sample(skill)) {
      expect(skillTag).toBe(skill);
      expect(prompt.operator).toBe('add');
      expect(Math.min(prompt.left, prompt.right)).toBeGreaterThan(0);
      expect(answerSpec.value - prompt.left).toBe(prompt.right);
      orders.add(`${String(prompt.left).length}+${String(prompt.right).length}`);
    }
    expect(orders).toEqual(new Set([`${longer}+${shorter}`, `${shorter}+${longer}`]));
  });

  it('add_2d_1d reaches all its 1620 pairs, 810 in each order', () => {
    const pairs = new Set(take(60_000, questionList('add_2d_1d', 'all')).map(({ prompt }) => `${prompt.left}+${prompt.right}`));
    expect([...pairs].filter((pair) => /^[1-9]\d\+[1-9]$/.test(pair))).toHaveLength(810);
    expect([...pairs].filter((pair) => /^[1-9]\+[1-9]\d$/.test(pair))).toHaveLength(810);
    expect(pairs.size).toBe(1620);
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

// The digits of a column depend on the others only through who carries. So a level reaches every
// sum when it reaches every pair of digits, in every column, with every set of carries.
describe('every sum up to three digits has a level', () => {
  function columns({ left, right }: { left: number; right: number }): string[] {
    const digit = (value: number, place: number) => Math.floor(value / place) % 10;
    const carried = [10, 100, 1000].filter((place) => (left % place) + (right % place) >= place).join();
    return [1, 10, 100].map((place) => `${place}: ${digit(left, place)}+${digit(right, place)} carries ${carried}`);
  }

  it.each<[number, number, AdditionSkill[]]>([
    [1, 1, ['add_1d']],
    [2, 1, ['add_2d_1d']],
    [1, 2, ['add_2d_1d']],
    [2, 2, ['add_no_carry_2d', 'add_carry_2d']],
    [3, 1, ['add_3d_1d']],
    [1, 3, ['add_3d_1d']],
    [3, 2, ['add_3d_2d']],
    [2, 3, ['add_3d_2d']],
    [3, 3, ['add_no_carry_3d', 'add_carry_3d']],
  ])('%i digits plus %i', (leftDigits, rightDigits, skills) => {
    const possible = new Set<string>();
    for (let left = 10 ** (leftDigits - 1); left < 10 ** leftDigits; left += 1) {
      for (let right = 10 ** (rightDigits - 1); right < 10 ** rightDigits; right += 1) {
        for (const column of columns({ left, right })) possible.add(column);
      }
    }
    // 1 + 999 is one pair in 16200, and the levels of equal sizes draw column by column.
    const draws = leftDigits === rightDigits ? 30_000 : 200_000;
    const reached = new Set<string>();
    for (const skill of skills) {
      for (const { prompt } of take(draws, questionList(skill, 'all'))) {
        if (String(prompt.left).length !== leftDigits || String(prompt.right).length !== rightDigits) continue;
        for (const column of columns(prompt)) reached.add(column);
      }
    }
    expect([...possible].filter((column) => !reached.has(column))).toEqual([]);
  });
});

// Records keep the engine version. If a list below changes, raise `engineVersion` and update both.
describe('the lists of engine version 1', () => {
  it('is the current version', () => {
    expect(engineVersion).toBe(1);
  });

  it.each<[SkillTag, string]>([
    ['add_1d', '1 + 3 = 4, 1 + 9 = 10, 2 + 7 = 9, 3 + 8 = 11'],
    ['add_2d_1d', '81 + 6 = 87, 1 + 62 = 63, 9 + 32 = 41, 1 + 48 = 49'],
    ['add_no_carry_2d', '51 + 47 = 98, 64 + 21 = 85, 10 + 16 = 26, 47 + 20 = 67'],
    ['add_carry_2d', '48 + 74 = 122, 36 + 48 = 84, 16 + 28 = 44, 45 + 25 = 70'],
    ['add_3d_1d', '351 + 6 = 357, 9 + 530 = 539, 4 + 810 = 814, 728 + 6 = 734'],
    ['add_3d_2d', '678 + 84 = 762, 37 + 332 = 369, 414 + 89 = 503, 109 + 81 = 190'],
    ['add_no_carry_3d', '214 + 115 = 329, 513 + 362 = 875, 263 + 504 = 767, 374 + 205 = 579'],
    ['add_carry_3d', '909 + 171 = 1080, 377 + 803 = 1180, 398 + 443 = 841, 888 + 496 = 1384'],
    ['sub_1d', '3 - 1 = 2, 13 - 5 = 8, 13 - 7 = 6, 5 - 1 = 4'],
    ['sub_2d_1d', '26 - 7 = 19, 23 - 2 = 21, 31 - 5 = 26, 18 - 1 = 17'],
    ['sub_3d_1d', '226 - 8 = 218, 530 - 5 = 525, 163 - 2 = 161, 133 - 1 = 132'],
    ['sub_no_borrow_2d', '33 - 31 = 2, 95 - 63 = 32, 78 - 73 = 5, 98 - 33 = 65'],
    ['sub_borrow_2d', '93 - 65 = 28, 30 - 17 = 13, 47 - 28 = 19, 80 - 16 = 64'],
    ['sub_3d_2d', '966 - 36 = 930, 670 - 79 = 591, 621 - 10 = 611, 596 - 21 = 575'],
    ['sub_no_borrow_3d', '978 - 440 = 538, 786 - 400 = 386, 771 - 730 = 41, 594 - 493 = 101'],
    ['sub_borrow_round', '400 - 281 = 119, 500 - 337 = 163, 700 - 374 = 326, 900 - 835 = 65'],
    ['sub_borrow_3d', '942 - 649 = 293, 719 - 382 = 337, 703 - 427 = 276, 350 - 203 = 147'],
    ['mul_table_2_5', '8 * 4 = 32, 4 * 7 = 28, 7 * 5 = 35, 8 * 3 = 24'],
    ['mul_table_6_9', '8 * 8 = 64, 9 * 9 = 81, 6 * 9 = 54, 6 * 8 = 48'],
    ['mul_table_10_12', '12 * 9 = 108, 10 * 10 = 100, 10 * 12 = 120, 2 * 11 = 22'],
    ['mul_2d_1d', '9 * 23 = 207, 6 * 33 = 198, 77 * 2 = 154, 12 * 4 = 48'],
    ['mul_near_base_2d', '46 * 81 = 3726, 39 * 32 = 1248, 69 * 23 = 1587, 26 * 11 = 286'],
    ['mul_2d_2d', '19 * 67 = 1273, 32 * 86 = 2752, 34 * 20 = 680, 97 * 82 = 7954'],
    ['div_table', '36 / 4 = 9, 24 / 8 = 3, 24 / 4 = 6, 56 / 8 = 7'],
    ['div_exact_2d_1d', '85 / 5 = 17, 60 / 4 = 15, 99 / 3 = 33, 28 / 2 = 14'],
    ['div_exact_3d_1d', '408 / 3 = 136, 144 / 4 = 36, 640 / 2 = 320, 972 / 2 = 486'],
    ['chain_3step', '7 * 3 - 4 + 42 = 59, 7 * 7 - 37 + 54 = 66, 8 * 2 + 49 + 24 = 89, 9 * 2 - 8 + 39 = 49'],
  ])('%s starts with %s', (skill, expected) => {
    const signs = { add: '+', subtract: '-', multiply: '*', divide: '/' };
    const shown = takeAny(4, questionList(skill, 'carry-one')).map(({ prompt, answerSpec }) => {
      const { first, steps } = prompt.kind === 'chain' ? prompt : { first: prompt, steps: [] };
      const others = steps.map(({ operator, right }) => ` ${signs[operator]} ${right}`).join('');
      return `${first.left} ${signs[first.operator]} ${first.right}${others} = ${answerSpec.value}`;
    });
    expect(shown.join(', ')).toBe(expected);
  });
});
