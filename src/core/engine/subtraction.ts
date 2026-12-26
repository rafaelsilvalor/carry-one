import { carrying2, fromColumns, type Column, type Operands } from './columns';
import type { SkillTag } from './question';
import type { Random } from './random';

export type SubtractionSkill = Extract<SkillTag, `sub_${string}`>;

/**
 * Draws the two numbers of a subtraction, always with a result above zero.
 * A new `sub_` skill does not compile until it is here.
 */
export const subtractions: Record<SubtractionSkill, (random: Random) => Operands> = {
  sub_1d: (random) => undoSum(random.int(1, 9), random.int(1, 9)),
  sub_2d_1d: (random) => ({ left: random.int(10, 99), right: random.int(1, 9) }),
  sub_3d_1d: (random) => ({ left: random.int(100, 999), right: random.int(1, 9) }),
  sub_no_borrow_2d: (random) => difference(random, ['no_carry', 'no_carry']),
  sub_borrow_2d: (random) => difference(random, ['carry', 'no_carry']),
  sub_3d_2d: (random) => ({ left: random.int(100, 999), right: random.int(10, 99) }),
  sub_no_borrow_3d: (random) => difference(random, ['no_carry', 'no_carry', 'no_carry']),
  sub_borrow_round: (random) => {
    const hundreds = random.int(2, 9);
    return { left: hundreds * 100, right: random.int(1, hundreds - 1) * 100 + random.int(1, 99) };
  },
  sub_borrow_3d: (random) => difference(random, [...random.pick(carrying2), 'no_carry']),
};

/** 7 + 6 = 13 becomes 13 - 7. */
function undoSum(right: number, result: number): Operands {
  return { left: right + result, right };
}

/**
 * 72 - 38 = 34 borrows where 38 + 34 carries, so the sum is built and then undone.
 * The first column never carries: the left number has as many digits as the right one.
 */
function difference(random: Random, columns: readonly Column[]): Operands {
  const first = columns.length - 1;
  // One column of the result is above zero, so the two numbers are never equal.
  const aboveZero = random.int(0, first);
  const { left: right, right: result } = fromColumns(
    random,
    columns,
    (pair, index) => (index < first || pair.left > 0) && (index !== aboveZero || pair.right > 0),
  );
  return undoSum(right, result);
}
