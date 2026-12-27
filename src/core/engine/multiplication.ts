import type { Operands } from './columns';
import type { SkillTag } from './question';
import type { Random } from './random';

type MultiplicationSkill = Exclude<Extract<SkillTag, `mul_${string}`>, `mul_table_${string}`>;

// No 1: like in the tables, it trains nothing.
const oneDigit = [2, 3, 4, 5, 6, 7, 8, 9];
const twoDigits = Array.from({ length: 90 }, (_, i) => i + 10);
const nearTen = twoDigits.filter((factor) => [1, 9].includes(factor % 10));
const notNearTen = twoDigits.filter((factor) => !nearTen.includes(factor));

const twoByOne = [...products(twoDigits, oneDigit), ...products(oneDigit, twoDigits)];
/** Each product once, even when both numbers are near a ten (docs/adr/0014). */
const nearBase = [...products(nearTen, twoDigits), ...products(notNearTen, nearTen)];
const twoByTwo = products(twoDigits, twoDigits);

/** Draws the two numbers of a product. A new `mul_` skill outside the tables does not compile until it is here. */
export const multiplications: Record<MultiplicationSkill, (random: Random) => Operands> = {
  mul_2d_1d: (random) => random.pick(twoByOne),
  mul_near_base_2d: (random) => random.pick(nearBase),
  mul_2d_2d: (random) => random.pick(twoByTwo),
};

function products(lefts: readonly number[], rights: readonly number[]): Operands[] {
  return lefts.flatMap((left) => rights.map((right) => ({ left, right })));
}
