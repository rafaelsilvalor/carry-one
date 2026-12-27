import type { ChainStep, Question, SkillTag } from './question';
import type { Random } from './random';

type ChainSkill = Extract<SkillTag, `chain_${string}`>;

const factors = { min: 2, max: 9 };
const steps = { min: 2, max: 99 };
/** After the product, no result is smaller: one digit would leave little to hold in the head. */
const smallestTotal = 10;

/** Draws a chain and its answer. A new `chain_` skill does not compile until it is here. */
export const chains: Record<ChainSkill, (random: Random) => Pick<Question, 'prompt' | 'answerSpec'>> = {
  chain_3step(random) {
    const left = random.int(factors.min, factors.max);
    const right = random.int(factors.min, factors.max);
    const second = drawStep(random, left * right);
    const third = drawStep(random, second.total);
    return {
      prompt: {
        kind: 'chain',
        first: { kind: 'operation', operator: 'multiply', left, right },
        steps: [second.step, third.step],
      },
      answerSpec: { kind: 'exact_number', value: third.total },
    };
  },
};

/** The sign comes before the number, or small totals would almost always go up. */
function drawStep(random: Random, total: number): { step: ChainStep; total: number } {
  const canSubtract = total - steps.min >= smallestTotal;
  if (canSubtract && random.pick(['add', 'subtract']) === 'subtract') {
    const right = random.int(steps.min, Math.min(steps.max, total - smallestTotal));
    return { step: { operator: 'subtract', right }, total: total - right };
  }
  const right = random.int(Math.max(steps.min, smallestTotal - total), steps.max);
  return { step: { operator: 'add', right }, total: total + right };
}
