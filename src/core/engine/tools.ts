import type { Prompt } from './question';

/**
 * What helps the person on the way to an answer: a sketch that shows the numbers they keep, and never
 * works anything out. `places` has room for one number for each digit: 70 and 15 of 47 + 38. `line` goes
 * from stop to stop: 77 and then 85. `rounding` has the round calculation and what puts it right: 87 and 2.
 */
export const tools = ['places', 'line', 'rounding'] as const;
export type Tool = (typeof tools)[number];

/** How many a person can take to a Training. */
export const maxTools = 2;

/** `chosen` is in the order of the choice, and one too many takes the place of the oldest. */
export function toggleTool(chosen: readonly Tool[], tool: Tool): Tool[] {
  return chosen.includes(tool) ? chosen.filter((other) => other !== tool) : [...chosen, tool].slice(-maxTools);
}

/** How many numbers a tool can hold at once in a question. 0 is a question that does not need it. */
export function slotsOf(tool: Tool, prompt: Prompt): number {
  switch (tool) {
    case 'places': {
      const digits = String(Math.max(...numbersIn(prompt))).length;
      return digits === 1 ? 0 : digits;
    }
    case 'line':
      return 4;
    case 'rounding':
      return 2;
  }
}

function numbersIn(prompt: Prompt): number[] {
  switch (prompt.kind) {
    case 'operation':
      return [prompt.left, prompt.right];
    case 'chain':
      return [...numbersIn(prompt.first), ...prompt.steps.map(({ right }) => right)];
  }
}
