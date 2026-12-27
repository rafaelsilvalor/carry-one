import type { Operands } from './columns';
import type { SkillTag } from './question';
import type { Random } from './random';

type DivisionSkill = Extract<SkillTag, `div_${string}`>;

const table = range(2, 12);
const oneDigit = range(2, 9);

const fromTable = undoProducts(table, table);
const twoDigits = undoProducts(oneDigit, range(10, 49)).filter(({ left }) => left <= 99);
const threeDigits = undoProducts(oneDigit, range(12, 499)).filter(({ left }) => left >= 100 && left <= 999);

/** Draws the two numbers of an exact division. A new `div_` skill does not compile until it is here. */
export const divisions: Record<DivisionSkill, (random: Random) => Operands> = {
  div_table: (random) => random.pick(fromTable),
  div_exact_2d_1d: (random) => random.pick(twoDigits),
  div_exact_3d_1d: (random) => random.pick(threeDigits),
};

/** 8 × 7 = 56 becomes 56 ÷ 8, so nothing is ever left over. */
function undoProducts(divisors: readonly number[], results: readonly number[]): Operands[] {
  return divisors.flatMap((right) => results.map((result) => ({ left: right * result, right })));
}

function range(min: number, max: number): number[] {
  return Array.from({ length: max - min + 1 }, (_, i) => min + i);
}
