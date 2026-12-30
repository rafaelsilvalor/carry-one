import type { RunEvent } from './runView';

/** A computer. A phone has no keys to keep a number with, and there the run is as without a tool. */
export const roomForTools = '(min-width: 800px) and (min-height: 481px) and (hover: hover) and (pointer: fine)';

/** On the row of the letters, and on the number keys. */
export const toolKeys: Partial<Record<string, RunEvent>> = {
  ' ': { type: 'keep' },
  '+': { type: 'keep' },
  Delete: { type: 'drop' },
  '-': { type: 'drop' },
  l: { type: 'clear' },
  L: { type: 'clear' },
  '*': { type: 'clear' },
  t: { type: 'swap' },
  T: { type: 'swap' },
  '/': { type: 'swap' },
};
