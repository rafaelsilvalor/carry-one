import { useCallback, useRef } from 'react';
import { useTimeInView } from './useTimeInView';

export interface RunClock {
  /** How long the run has been going, in milliseconds. */
  read(): number;
  /** When the first question appears. Only the first call counts. */
  start(at: number): void;
}

/**
 * A run with a duration counts from its first question, and nothing stops it. The others only count
 * the time that the screen is in front of the person, and can be paused.
 */
export function useRunClock(hasDuration: boolean, isPaused: boolean): RunClock {
  const startedAt = useRef<number | null>(null);
  const readInView = useTimeInView(isPaused);
  const read = useCallback(() => {
    if (!hasDuration) return readInView();
    return startedAt.current === null ? 0 : Math.max(0, performance.now() - startedAt.current);
  }, [hasDuration, readInView]);
  const start = useCallback((at: number) => {
    startedAt.current ??= at;
  }, []);
  return { read, start };
}
