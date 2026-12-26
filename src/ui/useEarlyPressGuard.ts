import { useLayoutEffect, useRef, type MouseEvent } from 'react';

/**
 * A press this early was meant for the screen before: someone in a hurry to skip the last feedback
 * presses Enter, or taps OK, just as the screen changes. The same goes for a double click.
 */
export const ignorePressMs = 600;

/** For `onClickCapture` on the whole screen: while it is new, no press reaches a button. */
export function useEarlyPressGuard(isOn: boolean) {
  const shownAt = useRef(0);
  useLayoutEffect(() => {
    shownAt.current = performance.now();
  }, []);
  return (event: MouseEvent) => {
    if (!isOn || performance.now() - shownAt.current >= ignorePressMs) return;
    event.preventDefault();
    event.stopPropagation();
  };
}
