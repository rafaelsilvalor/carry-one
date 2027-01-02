import { useSyncExternalStore } from 'react';
import { readPadGuide, readPadSize, readPadWay, savePadGuide, savePadSize, savePadWay } from '../../storage/settings';

/** How a number is written with a pad: a button for each digit, or a hand for each place. */
export const padWays = ['digits', 'soroban'] as const;
export type PadWay = (typeof padWays)[number];

/** What the question shows to who uses a pad: the buttons over the keys, a drawing of the pad, both, or nothing. */
export const padGuides = ['bar', 'drawing', 'both', 'none'] as const;
export type PadGuide = (typeof padGuides)[number];

/** The buttons of the drawing: larger than the true ones, so the numbers are easy to read, or as they are. */
export const padSizes = ['large', 'real'] as const;
export type PadSize = (typeof padSizes)[number];

/** Digits until someone chooses, because there is nothing to learn in them. */
export const usePadWay = choiceOf(padWays, readPadWay, savePadWay);
export const usePadGuide = choiceOf(padGuides, readPadGuide, savePadGuide);
export const usePadSize = choiceOf(padSizes, readPadSize, savePadSize);

/** One choice kept on the device, the same everywhere on the screen. The first option holds until someone chooses. */
function choiceOf<Option extends string>(options: readonly [Option, ...Option[]], read: () => string | null, save: (option: string) => void) {
  const listeners = new Set<() => void>();
  let current: Option | undefined;
  const readCurrent = (): Option => {
    if (current === undefined) {
      const kept = read();
      current = options.find((option) => option === kept) ?? options[0];
    }
    return current;
  };
  const subscribe = (listener: () => void) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
  };
  const choose = (next: Option) => {
    current = next;
    save(next);
    for (const listener of listeners) listener();
  };
  return (): [Option, (next: Option) => void] => [useSyncExternalStore(subscribe, readCurrent, () => options[0]), choose];
}
