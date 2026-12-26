import type { Random } from './random';

export interface Operands {
  left: number;
  right: number;
}

export type Column = 'carry' | 'no_carry';

/** Units first. Every way for two columns to carry at least once. */
export const carrying2: Column[][] = [
  ['carry', 'no_carry'],
  ['no_carry', 'carry'],
  ['carry', 'carry'],
];

const digits = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
const digitPairs = digits.flatMap((left) => digits.map((right) => ({ left, right })));

/**
 * Builds the two numbers of a sum digit by digit, from the units up, choosing only among pairs
 * that carry as asked and that `allows` accepts. Index 0 is the units.
 */
export function fromColumns(
  random: Random,
  columns: readonly Column[],
  allows: (pair: Operands, index: number) => boolean,
): Operands {
  const total = { left: 0, right: 0 };
  let place = 1;
  let carried = 0;
  for (const [index, wanted] of columns.entries()) {
    const carriesWith = (pair: Operands) => pair.left + pair.right + carried >= 10;
    const pair = random.pick(
      digitPairs.filter((option) => allows(option, index) && carriesWith(option) === (wanted === 'carry')),
    );
    total.left += pair.left * place;
    total.right += pair.right * place;
    carried = carriesWith(pair) ? 1 : 0;
    place *= 10;
  }
  return total;
}
