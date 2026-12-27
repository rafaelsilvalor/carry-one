import type { Operands } from './columns';
import type { SkillTag } from './question';
import type { Random } from './random';

type TableSkill = Extract<SkillTag, `mul_table_${string}`>;

const factors = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
/** Both orders are here: 4 × 7 and 7 × 4. */
const products = factors.flatMap((left) => factors.map((right) => ({ left, right })));

function productsWhere(fits: (smaller: number, larger: number) => boolean): Operands[] {
  return products.filter(({ left, right }) => fits(Math.min(left, right), Math.max(left, right)));
}

const from2To5 = productsWhere((smaller, larger) => smaller <= 5 && larger <= 9);
const from6To9 = productsWhere((smaller, larger) => smaller >= 6 && larger <= 9);
const from10To12 = productsWhere((_, larger) => larger >= 10);

/** Draws the two numbers of a product. A new `mul_table_` skill does not compile until it is here. */
export const multiplicationTables: Record<TableSkill, (random: Random) => Operands> = {
  mul_table_2_5: (random) => random.pick(from2To5),
  mul_table_6_9: (random) => random.pick(from6To9),
  mul_table_10_12: (random) => random.pick(from10To12),
};
