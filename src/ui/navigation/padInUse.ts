import { useSyncExternalStore } from 'react';

let isInUse = false;
const listeners = new Set<() => void>();

/** Whether the last press came from a pad. */
export function setPadInUse(next: boolean): void {
  if (next === isInUse) return;
  isInUse = next;
  for (const listener of listeners) listener();
}

export const usePadInUse = (): boolean => useSyncExternalStore(subscribe, () => isInUse);

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
