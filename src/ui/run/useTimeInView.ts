import { useCallback, useEffect, useRef } from 'react';

/** Reads how long the screen has been in front of the person: a hidden tab does not count, nor while it is paused. */
export function useTimeInView(isPaused = false): () => number {
  const watch = useRef<{ ms: number; since: number | null }>({ ms: 0, since: null });
  const read = useCallback(() => {
    const { ms, since } = watch.current;
    return since === null ? ms : ms + performance.now() - since;
  }, []);
  useEffect(() => {
    const update = () => {
      watch.current = { ms: read(), since: document.hidden || isPaused ? null : performance.now() };
    };
    update();
    document.addEventListener('visibilitychange', update);
    return () => document.removeEventListener('visibilitychange', update);
  }, [read, isPaused]);
  return read;
}
