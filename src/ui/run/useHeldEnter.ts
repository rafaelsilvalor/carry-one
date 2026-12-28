import { useCallback, useEffect, useRef } from 'react';

/** Reads whether Enter is being held down: the browser then presses the focused button again and again. */
export function useHeldEnter(): () => boolean {
  const isHeld = useRef(false);
  useEffect(() => {
    // On the way down, so it is known before any other handler of the same key.
    const onKeyDown = ({ key, repeat }: KeyboardEvent) => {
      if (key === 'Enter') isHeld.current = repeat;
    };
    const letGo = () => {
      isHeld.current = false;
    };
    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('keyup', letGo, true);
    window.addEventListener('blur', letGo);
    return () => {
      window.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('keyup', letGo, true);
      window.removeEventListener('blur', letGo);
    };
  }, []);
  return useCallback(() => isHeld.current, []);
}
