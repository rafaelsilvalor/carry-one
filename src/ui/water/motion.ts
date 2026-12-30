import { useSyncExternalStore } from 'react';
import { readMotion, saveMotion } from '../../storage/settings';

export const paces = ['full', 'soft', 'still'] as const;
export type Pace = (typeof paces)[number];

/** What moves behind the game. The last two are about the time with a question open. */
export interface Motion {
  pace: Pace;
  waterInQuestions: boolean;
  constantsInQuestions: boolean;
}

/** `full water constants`, without the words of what is off. Anything else is as if nothing was saved. */
export function readMotionText(saved: string | null, wantsLess: boolean): Motion {
  const [pace, ...moving] = saved?.split(' ') ?? [];
  const known = paces.find((name) => name === pace);
  if (known === undefined) return { pace: wantsLess ? 'still' : 'full', waterInQuestions: true, constantsInQuestions: true };
  return { pace: known, waterInQuestions: moving.includes('water'), constantsInQuestions: moving.includes('constants') };
}

export function motionText({ pace, waterInQuestions, constantsInQuestions }: Motion): string {
  return [pace, waterInQuestions && 'water', constantsInQuestions && 'constants'].filter(Boolean).join(' ');
}

const withoutBrowser = readMotionText(null, false);
let current: Motion | undefined;
const listeners = new Set<() => void>();

/** Read on the first use, when the page already exists. */
function readCurrent(): Motion {
  current ??= readMotionText(readMotion(), matchMedia('(prefers-reduced-motion: reduce)').matches);
  return current;
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Saves the choice too. */
function setMotion(next: Motion): void {
  current = next;
  saveMotion(motionText(next));
  for (const listener of listeners) listener();
}

export function useMotion(): [Motion, (next: Motion) => void] {
  return [useSyncExternalStore(subscribe, readCurrent, () => withoutBrowser), setMotion];
}
