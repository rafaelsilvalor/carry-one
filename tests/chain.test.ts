import { describe, expect, it } from 'vitest';
import { chains } from '../src/core/engine/chain';
import type { Question } from '../src/core/engine/question';
import { questionList } from '../src/core/engine/questionList';
import type { Random } from '../src/core/engine/random';
import { seeds, takeAny } from './samples';

/** 8 × 7 − 19 + 6 is [8, 7, -19, 6]. */
type Chain = [number, number, number, number];

const countOfChains = 1_170_978;
const between = (value: number, min: number, max: number) => Number.isInteger(value) && value >= min && value <= max;

/** The definition again, on signed numbers. */
function fits([left, right, second, third]: Chain): boolean {
  return (
    [left, right].every((factor) => between(factor, 2, 9)) &&
    [second, third].every((step) => between(Math.abs(step), 2, 99)) &&
    left * right + second >= 10 &&
    left * right + second + third >= 10
  );
}

function chainOf({ prompt }: Pick<Question, 'prompt'>): Chain {
  if (prompt.kind !== 'chain') throw new Error(`Not a chain: ${prompt.kind}`);
  const { first, steps } = prompt;
  const [second, third, ...others] = steps.map(({ operator, right }) => (operator === 'add' ? right : -right));
  if (first.operator !== 'multiply' || second === undefined || third === undefined || others.length > 0) {
    throw new Error(`Not a product and two steps: ${JSON.stringify(prompt)}`);
  }
  return [first.left, first.right, second, third];
}

/** Every way to answer the draws of `run`, one after another. */
function everyDraw<T>(run: (random: Random) => T, visit: (result: T) => void): void {
  let path: { at: number; options: number }[] = [];
  for (;;) {
    let depth = 0;
    const choose = (options: number) => {
      if (options < 1) throw new Error('There is nothing to draw from');
      const choice = (path[depth] ??= { at: 0, options });
      depth += 1;
      return choice.at;
    };
    const int = (min: number, max: number) => min + choose(max - min + 1);
    visit(run({ int, pick: (items) => items.at(int(0, items.length - 1)) as (typeof items)[number] }));

    // Moves on the last draw that still has an option, and starts over the ones after it.
    const last = path.findLastIndex(({ at, options }) => at + 1 < options);
    if (last < 0) return;
    path = path.slice(0, last + 1).map((choice, i) => (i === last ? { ...choice, at: choice.at + 1 } : choice));
  }
}

describe('chain_3step', () => {
  it('only gives a product of the tables from 2 to 9 and two steps, never under 10 after the product', () => {
    for (const question of seeds.flatMap((seed) => takeAny(10, questionList('chain_3step', seed)))) {
      const chain = chainOf(question);
      const [left, right, second, third] = chain;
      expect(question.skillTag).toBe('chain_3step');
      expect(fits(chain), chain.join()).toBe(true);
      expect(question.answerSpec).toEqual({ kind: 'exact_number', value: left * right + second + third });
    }
  });

  // One chain in 2.4 million draws is too rare to wait for, so this tries every draw instead.
  it('can draw every chain that fits, and no other', () => {
    const code = ([left, right, second, third]: Chain) => ((left * 10 + right) * 200 + second + 100) * 200 + third + 100;
    const drawn = new Set<number>();
    let outside = 0;
    everyDraw(chains.chain_3step, (content) => {
      const chain = chainOf(content);
      if (!fits(chain)) outside += 1;
      drawn.add(code(chain));
    });

    let possible = 0;
    let missing = 0;
    for (let left = 2; left <= 9; left += 1)
      for (let right = 2; right <= 9; right += 1)
        for (let second = -99; second <= 99; second += 1)
          for (let third = -99; third <= 99; third += 1) {
            const chain: Chain = [left, right, second, third];
            if (!fits(chain)) continue;
            possible += 1;
            if (!drawn.has(code(chain))) missing += 1;
          }
    expect({ possible, missing, outside }).toEqual({ possible: countOfChains, missing: 0, outside: 0 });
  });

  // The same from the seed, with what comes out often enough to be waited for.
  it('reaches from one seed every product with every second step, and every third step', () => {
    const range = Array.from({ length: 199 }, (_, i) => i - 99);
    const factors = range.filter((value) => between(value, 2, 9));
    const starts = factors.flatMap((left) =>
      factors.flatMap((right) =>
        range.filter((second) => fits([left, right, second, 99])).map((second) => `${left},${right},${second}`),
      ),
    );
    const endings = range.filter((third) => between(Math.abs(third), 2, 99)).map(String);
    const reached = new Set<string>();
    for (const question of takeAny(250_000, questionList('chain_3step', 'all'))) {
      const [left, right, second, third] = chainOf(question);
      reached.add(`${left},${right},${second}`).add(String(third));
    }
    expect([...reached].sort()).toEqual([...starts, ...endings].sort());
  });
});
