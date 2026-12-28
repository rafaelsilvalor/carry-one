import { useLayoutEffect, useRef, type MouseEvent } from 'react';

/**
 * A press this early was meant for the screen before: someone in a hurry to skip the last feedback
 * presses Enter, or taps OK, just as the screen changes. The same goes for a double click.
 */
export const ignorePressMs = 600;

/**
 * For `onClickCapture` on the whole screen: while it is new, no press reaches a button. Give `part` when
 * something can open inside the screen: it is new again whenever `part` changes.
 */
export function useEarlyPressGuard(isOn: boolean, part?: unknown) {
  const shownAt = useRef(0);
  useLayoutEffect(() => {
    shownAt.current = performance.now();
  }, [part]);
  return (event: MouseEvent) => {
    if (!isOn || performance.now() - shownAt.current >= ignorePressMs) return;
    event.preventDefault();
    event.stopPropagation();
  };
}
