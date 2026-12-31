import { useSyncExternalStore } from 'react';
import { readPadWay, savePadWay } from '../../storage/settings';

/** How a number is written with a pad: a button for each digit, or a hand for each place. */
export const padWays = ['digits', 'soroban'] as const;
export type PadWay = (typeof padWays)[number];

let current: PadWay | undefined;
const listeners = new Set<() => void>();

/** Digits until someone chooses, because there is nothing to learn in them. */
function readCurrent(): PadWay {
  current ??= padWays.find((way) => way === readPadWay()) ?? 'digits';
  return current;
}

function setPadWay(next: PadWay): void {
  current = next;
  savePadWay(next);
  for (const listener of listeners) listener();
}

export const usePadWay = (): [PadWay, (next: PadWay) => void] => [useSyncExternalStore(subscribe, readCurrent, () => 'digits' as const), setPadWay];

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
