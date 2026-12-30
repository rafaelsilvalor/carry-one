import type { Prompt } from './question';

/** What helps the person on the way to an answer. `places` has room for one number for each digit: 40 and 7 of 47. */
export type Tool = 'places';

/** How many numbers a tool can hold at once in a question. 0 is a question that does not need it. */
export function slotsOf(tool: Tool, prompt: Prompt): number {
  switch (tool) {
    case 'places': {
      const digits = String(Math.max(...numbersIn(prompt))).length;
      return digits === 1 ? 0 : digits;
    }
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
