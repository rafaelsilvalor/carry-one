import { carrying2, fromColumns, type Column, type Operands } from './columns';
import type { SkillTag } from './question';
import type { Random } from './random';

export type AdditionSkill = Extract<SkillTag, `add_${string}`>;

// Every way to carry at least once, so no sum is left out.
const carrying3: Column[][] = [
  ...carrying2.flatMap((lower): Column[][] => [
    [...lower, 'no_carry'],
    [...lower, 'carry'],
  ]),
  ['no_carry', 'no_carry', 'carry'],
];

/** Draws the two numbers of a sum. A new `add_` skill does not compile until it is here. */
export const additions: Record<AdditionSkill, (random: Random) => Operands> = {
  add_1d: (random) => ({ left: random.int(1, 9), right: random.int(1, 9) }),
  add_2d_1d: (random) => inEitherOrder(random, random.int(10, 99), random.int(1, 9)),
  add_no_carry_2d: (random) => sum(random, ['no_carry', 'no_carry']),
  add_carry_2d: (random) => sum(random, random.pick(carrying2)),
  add_3d_1d: (random) => inEitherOrder(random, random.int(100, 999), random.int(1, 9)),
  add_3d_2d: (random) => inEitherOrder(random, random.int(100, 999), random.int(10, 99)),
  add_no_carry_3d: (random) => sum(random, ['no_carry', 'no_carry', 'no_carry']),
  add_carry_3d: (random) => sum(random, random.pick(carrying3)),
};

function inEitherOrder(random: Random, longer: number, shorter: number): Operands {
  return random.pick([
    { left: longer, right: shorter },
    { left: shorter, right: longer },
  ]);
}

function sum(random: Random, columns: readonly Column[]): Operands {
  const first = columns.length - 1;
  // No number starts with zero.
  return fromColumns(random, columns, (pair, index) => index < first || Math.min(pair.left, pair.right) > 0);
}
