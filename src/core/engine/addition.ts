import type { SkillTag } from './question';
import type { Random } from './random';

export type AdditionSkill = Extract<SkillTag, `add_${string}`>;

export interface Operands {
  left: number;
  right: number;
}

/** Whether a column must carry the one, must not, or may do either. */
type Carry = 'carry' | 'no_carry' | 'either';

/** Draws the two numbers of a sum. A new `add_` skill does not compile until it is here. */
export const additions: Record<AdditionSkill, (random: Random) => Operands> = {
  add_1d: (random) => ({ left: random.int(1, 9), right: random.int(1, 9) }),
  add_2d_1d: (random) => ({ left: random.int(10, 99), right: random.int(1, 9) }),
  add_no_carry_2d: (random) => fromColumns(random, ['no_carry', 'no_carry']),
  // The leading column may carry too, but never alone: 72 + 65 changes no other digit.
  add_carry_2d: (random) => fromColumns(random, ['carry', 'either']),
  add_no_carry_3d: (random) => fromColumns(random, ['no_carry', 'no_carry', 'no_carry']),
  add_carry_3d: (random) =>
    fromColumns(
      random,
      random.pick<Carry[]>([
        ['carry', 'no_carry', 'either'],
        ['no_carry', 'carry', 'either'],
        ['carry', 'carry', 'either'],
      ]),
    ),
};

const digits = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
const digitPairs = digits.flatMap((left) => digits.map((right) => ({ left, right })));

/** Builds both numbers digit by digit, from the units up, choosing only among pairs that fit. */
function fromColumns(random: Random, columns: readonly Carry[]): Operands {
  const total = { left: 0, right: 0 };
  let place = 1;
  let carried = 0;
  for (const [index, wanted] of columns.entries()) {
    const smallest = index === columns.length - 1 ? 1 : 0; // No number starts with zero.
    const carriesWith = (pair: Operands) => pair.left + pair.right + carried >= 10;
    const pair = random.pick(
      digitPairs.filter(
        (option) =>
          Math.min(option.left, option.right) >= smallest &&
          (wanted === 'either' || carriesWith(option) === (wanted === 'carry')),
      ),
    );
    total.left += pair.left * place;
    total.right += pair.right * place;
    carried = carriesWith(pair) ? 1 : 0;
    place *= 10;
  }
  return total;
}
