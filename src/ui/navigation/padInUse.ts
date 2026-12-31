import { useSyncExternalStore } from 'react';

const isNow = { inUse: false, connected: false };
const listeners = new Set<() => void>();

function set(what: keyof typeof isNow, next: boolean): void {
  if (next === isNow[what]) return;
  isNow[what] = next;
  for (const listener of listeners) listener();
}

/** Whether the last press came from a pad. */
export const setPadInUse = (next: boolean) => set('inUse', next);
export const usePadInUse = (): boolean => useSyncExternalStore(subscribe, () => isNow.inUse, () => false);

/** Whether there is one. The browser only tells after its first press. */
export const setPadConnected = (next: boolean) => set('connected', next);
export const usePadConnected = (): boolean => useSyncExternalStore(subscribe, () => isNow.connected, () => false);

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
